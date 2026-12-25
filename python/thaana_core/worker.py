"""Serialized, lazy Node worker for one MCP server process."""
import json
import subprocess
import threading
from pathlib import Path


class Worker:
    def __init__(self, timeout=30):
        self.lock = threading.Lock()
        self.process = None
        self.timeout = timeout

    def _stop(self):
        proc, self.process = self.process, None
        if proc is not None:
            if proc.poll() is None:
                proc.kill()
            proc.wait()
            proc.stdin.close()
            proc.stdout.close()

    def close(self):
        with self.lock:
            self._stop()

    def request(self, rows):
        payload = json.dumps(rows, allow_nan=False).encode() + b'\n'
        with self.lock:
            if self.process is None or self.process.poll() is not None:
                self._stop()
                self.process = subprocess.Popen(
                    ['node', str(Path(__file__).with_name('bridge.cjs')), '--stdio'],
                    stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
            proc = self.process
            response = []

            def exchange():
                try:
                    proc.stdin.write(payload)
                    proc.stdin.flush()
                    response.append(proc.stdout.readline())
                except OSError:
                    pass

            # Include blocked writes in the deadline. Never reuse a timed-out pipe.
            thread = threading.Thread(target=exchange, daemon=True)
            thread.start()
            thread.join(self.timeout)
            if thread.is_alive():
                self._stop()
                thread.join()
                raise TimeoutError('Text engine deadline exceeded')
            try:
                result = json.loads(response[0])
                if isinstance(result, list) and len(result) == len(rows):
                    return result
            except (IndexError, ValueError):
                pass
            self._stop()
            raise ValueError('Invalid toolkit call or unavailable engine')
