"""Talks to phyphox's remote-access web server and hands back new sensor samples.

Only the standard library is used, so the probe runs without a venv.
"""

import http.client
import json
from dataclasses import dataclass, field
from urllib.parse import urlsplit

# iPhone phyphox serves on port 80 (Android uses 8080). On an iPhone Personal Hotspot
# the phone itself is usually 172.20.10.1.
DEFAULT_URL = "http://172.20.10.1"

# Seconds to wait for one HTTP reply. Too long and a dropout freezes the steering for
# that long; too short and a slow Wi-Fi moment counts as a failure. 0.5 s failed often
# on an iPhone hotspot.
REQUEST_TIMEOUT_S = 1.5

# Buffer names, matching steering.phyphox.
ACC_BUFFERS = ("accX", "accY", "accZ")
GYR_BUFFERS = ("gyrX", "gyrY", "gyrZ")

# Network trouble a caller should treat as "try again", without importing http/socket itself.
NetworkError = (http.client.HTTPException, OSError)


@dataclass
class Samples:
    """New samples since the last poll. Each list is aligned with its time list."""

    acc_time: list[float] = field(default_factory=list)
    acc: dict[str, list[float]] = field(default_factory=dict)
    gyr_time: list[float] = field(default_factory=list)
    gyr: dict[str, list[float]] = field(default_factory=dict)
    measuring: bool = False


class PhyphoxClient:
    """Polls /get for only the samples newer than the last ones seen.

    phyphox's syntax: `gyr_time=T` returns times after T, and `gyrZ=T|gyr_time` returns
    the gyrZ values at those same times. So no sample is skipped or sent twice.

    One TCP connection is kept open and reused (HTTP keep-alive): opening a new one for
    every poll, 50 times a second, made the phone's server time out.
    """

    def __init__(self, base_url: str = DEFAULT_URL):
        parts = urlsplit(base_url if "//" in base_url else "http://" + base_url)
        self.host = parts.hostname or "172.20.10.1"
        self.port = parts.port or 80
        self.conn: http.client.HTTPConnection | None = None
        # -1 before the first poll, so the first request returns everything recorded so far.
        self.last_acc_t = -1.0
        self.last_gyr_t = -1.0

    def _request(self, path: str) -> dict:
        if self.conn is None:
            self.conn = http.client.HTTPConnection(self.host, self.port, timeout=REQUEST_TIMEOUT_S)
        self.conn.request("GET", path)
        resp = self.conn.getresponse()
        body = resp.read()  # must read fully before the connection can be reused
        if resp.getheader("Connection", "").lower() == "close":
            self.close()
        return json.loads(body)

    def _get_json(self, path: str) -> dict:
        """GET with one silent retry on a fresh connection, for when the phone closed the old one."""
        try:
            return self._request(path)
        except (http.client.RemoteDisconnected, BrokenPipeError, ConnectionResetError):
            self.close()
            return self._request(path)
        except NetworkError:
            self.close()  # a half-finished request leaves the connection unusable
            raise

    def close(self) -> None:
        if self.conn is not None:
            self.conn.close()
            self.conn = None

    def start(self) -> bool:
        """Press phyphox's play button remotely. Returns True if the phone accepted."""
        return bool(self._get_json("/control?cmd=start").get("result"))

    def title(self) -> str:
        """The loaded experiment's title, to check the right one is open."""
        return self._get_json("/config").get("title", "?")

    def poll(self) -> Samples:
        """Fetch every sample recorded since the previous poll."""
        a, g = self.last_acc_t, self.last_gyr_t
        parts = [f"acc_time={a}", f"gyr_time={g}"]
        parts += [f"{name}={a}%7Cacc_time" for name in ACC_BUFFERS]  # %7C is "|"
        parts += [f"{name}={g}%7Cgyr_time" for name in GYR_BUFFERS]
        data = self._get_json("/get?" + "&".join(parts))

        buf = data.get("buffer", {})

        def values(name: str) -> list[float]:
            # phyphox sometimes leaves a buffer out of a reply (seen once on an iPhone,
            # probably while the sensors start up). Treat that as "no new samples this
            # poll", not a crash; the next poll asks again from the same time.
            return buf.get(name, {}).get("buffer", [])

        acc_t, gyr_t = values("acc_time"), values("gyr_time")
        acc = {n: values(n) for n in ACC_BUFFERS}
        gyr = {n: values(n) for n in GYR_BUFFERS}
        # Only use a sensor's samples if its values line up with its times.
        if any(len(v) != len(acc_t) for v in acc.values()):
            acc_t, acc = [], {n: [] for n in ACC_BUFFERS}
        if any(len(v) != len(gyr_t) for v in gyr.values()):
            gyr_t, gyr = [], {n: [] for n in GYR_BUFFERS}

        s = Samples(
            acc_time=acc_t,
            acc=acc,
            gyr_time=gyr_t,
            gyr=gyr,
            measuring=bool(data.get("status", {}).get("measuring")),
        )
        if s.acc_time:
            self.last_acc_t = s.acc_time[-1]
        if s.gyr_time:
            self.last_gyr_t = s.gyr_time[-1]
        return s
