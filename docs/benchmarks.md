# Performance notes

## Local run

The host was x86-64 NixOS, Intel Core i7-12700H, Node 24.22.3 and FFmpeg 8.1.3. A synthetic 640 × 360, 30 FPS, 10 second VP8 IVF fixture contained 300 frames and 1,277,539 bytes. The Node script reads records using the same incremental reader as the lab. Each fresh process made ten passes over the same local file, with no artificial pacing.

| Run | Packets | Wall ms | CPU ms | CPU % of one core | Peak RSS MiB | Packets/s |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 3,000 | 128.7 | 140.8 | 109.4 | 74.5 | 23,310 |
| 2 | 3,000 | 122.9 | 137.9 | 112.2 | 73.9 | 24,401 |
| 3 | 3,000 | 120.5 | 137.0 | 113.7 | 74.1 | 24,906 |

CPU includes Node worker threads and can exceed 100%. RSS includes the runtime. These short runs include file cache effects. Throughput measures packet parsing only. A separate FFmpeg sanity check decoded all 300 frames to a null sink in 155 ms wall time using 176 ms CPU and 32,296 KiB peak RSS. Neither workload establishes browser FPS, playback quality or Pi capacity.

Reproduce from the project root in the dev shell with a fresh fixture path.

```sh
ffmpeg -f lavfi -i testsrc2=size=640x360:rate=30 -t 10 -c:v libvpx -deadline realtime -cpu-used 8 -threads 2 -b:v 1M -an /tmp/afterglow-vp8.ivf
for run in 1 2 3; do
  node frontend/scripts/bench-ivf.mjs /tmp/afterglow-vp8.ivf 10
done
ffmpeg -benchmark -threads 1 -i /tmp/afterglow-vp8.ivf -f null -
```

## Browser protocol and limits

Run `npm run test:e2e -- tests/lab.spec.ts --workers=1` in frontend after installing dependencies. The test generates five-second VP8 IVF and VP8/Opus WebM fixtures. It reports frame count, average Canvas draws per second, the last media clock offset, aggregate Chromium CPU time divided by elapsed time and sampled Linux RSS across browser processes. Shared pages can be counted more than once. Process churn can distort CPU deltas. Repeat with an otherwise idle machine and compare at least three runs. Record browser version, acceleration, resolution and power mode. No browser measurements were available in the initial sandbox.

- IVF supports VP8 video only with a 32-byte header, a keyframe first, nondecreasing timestamps, gaps up to 60 seconds, frames up to 16 MiB and header dimensions up to 4096 per axis. Input is paced by the monotonic clock. A slow decoder can lag. The decoder queue is bounded and each output frame is closed after drawing. Use trusted files.
- MP4/WebM support depends on installed browser codecs. The browser handles demuxing and A/V synchronization. The audio graph applies gain. [Video frame callbacks](https://developer.mozilla.org/en-US/docs/Web/API/HTMLVideoElement/requestVideoFrameCallback) drive Canvas. The offset compares frame PTS and media time at the callback. Hardware latency requires external measurement. For a perceptual check use an authorized clip with matching flash and click, then watch for drift over several minutes.
- Desktop access uses viewport, hover and pointer capabilities. It is a usability heuristic. The lab has Play and Stop, with a fresh start on each play. Do not infer desktop support solely from screen size.

## Pi protocol

Record the board, RAM, architecture, OS and temperature. Measure idle and loaded worker CPU and RSS with `pidstat -u -r -p "$(systemctl show -p MainPID --value afterglow)" 1 60` if sysstat is available. Compare a minute idle, health checks and a few manual searches within quota. Record response latency, failures and thermal throttling separately. The video and lab workloads belong to the viewing client. Pi deployment and load checks are outstanding.
