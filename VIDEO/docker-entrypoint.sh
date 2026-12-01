#!/bin/sh
# 容器启动时用当前 Python 解析 pip 安装的 nvidia/*/lib，避免硬编码 site-packages 路径。
set -e

if [ "${_ONNX_NVIDIA_LD_PATH_DONE:-}" != "1" ]; then
  NVIDIA_ORT_LD="$(python -c "
import glob
import os
import site

paths = sorted({
    d
    for root in site.getsitepackages()
    for d in glob.glob(os.path.join(root, 'nvidia', '*', 'lib'))
    if os.path.isdir(d)
})
print(':'.join(paths))
" 2>/dev/null || true)"

  if [ -n "$NVIDIA_ORT_LD" ]; then
    if [ -n "${LD_LIBRARY_PATH:-}" ]; then
      export LD_LIBRARY_PATH="${NVIDIA_ORT_LD}:${LD_LIBRARY_PATH}"
    else
      export LD_LIBRARY_PATH="${NVIDIA_ORT_LD}"
    fi
  fi
  export _ONNX_NVIDIA_LD_PATH_DONE=1
fi

# Wait for PostgreSQL to finish recovery and accept connections (only for main run.py)
case "$*" in
  *run.py*)
    python -c "
import os, time
try:
    import psycopg2
    from dotenv import load_dotenv
    load_dotenv('/app/.env', override=False)
    url = os.getenv('DATABASE_URL', '').replace('postgresql+psycopg2://', 'postgresql://')
    if url:
        for i in range(45):
            try:
                conn = psycopg2.connect(url, connect_timeout=3)
                conn.close()
                print('PostgreSQL ready!')
                break
            except Exception as e:
                print(f'Waiting for PostgreSQL ({i+1}/45): {e}', flush=True)
                time.sleep(1)
except Exception:
    pass
" || true
    ;;
esac

exec "$@"
