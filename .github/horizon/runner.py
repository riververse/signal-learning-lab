"""Launch an isolated model on the GitHub-hosted x64 CPU and run Horizon."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import secrets
import subprocess
import tarfile
import tempfile
import time
import urllib.request

BASE = Path(__file__).resolve().parent
ENGINE = 'https://github.com/ggml-org/llama.cpp/releases/download/b13733/llama-b13733-bin-ubuntu-x64.tar.gz'
MODEL = 'https://huggingface.co/unsloth/Qwen3-4B-Instruct-2507-GGUF/resolve/main/Qwen3-4B-Instruct-2507-Q4_K_M.gguf'
ENGINE_HASH = 'c802158d8e14a35c5ea9283627ffef40bcbcb52e5bb67a0584050f3eaa81877e'
MODEL_HASH = '3605803b982cb64aead44f6c1b2ae36e3acdb41d8e46c8a94c6533bc4c67e597'


def download(folder, url, digest):
    dest = folder / url.split('/')[-1]
    def valid(file):
        with file.open('rb') as stream:
            return hashlib.file_digest(stream, 'sha256').hexdigest() == digest
    if dest.exists() and valid(dest):
        return dest
    tmp = dest.with_suffix('.part')
    subprocess.run(['curl','--fail','--location','--silent','--show-error','--retry','3',
                    '--retry-all-errors','--max-time','480','--output',str(tmp),url],check=True)
    if not valid(tmp):
        raise ValueError('File verification failed: ' + dest.name)
    tmp.replace(dest)
    return dest


def run():
    p = argparse.ArgumentParser()
    p.add_argument('--history', type=Path, required=True)
    p.add_argument('--out', type=Path, required=True)
    p.add_argument('--cache', type=Path, required=True)
    a = p.parse_args()
    a.cache.mkdir(exist_ok=True,parents=True)
    engine = download(a.cache,ENGINE,ENGINE_HASH)
    model = download(a.cache,MODEL,MODEL_HASH)
    cfg = json.loads((BASE/'data/config.json').read_text())['ai']
    if (cfg.get('provider') != 'openai' or cfg.get('base_url') != 'http://127.0.0.1:18087/v1'
            or cfg.get('api_key_env') != 'HORIZON_LOCAL_KEY' or cfg.get('provider_chain')):
        raise ValueError('Only the local endpoint is supported')
    with tempfile.TemporaryDirectory() as tmp:
        with tarfile.open(engine) as tar:
            tar.extractall(tmp, filter='data')
        exe = next(Path(tmp).rglob('llama-server'))
        token = secrets.token_urlsafe(32)
        cmd = [str(exe), '-m', str(model.resolve()), '--alias',cfg['model'],'--host','127.0.0.1',
               '--port','18087','--parallel','3','--ctx-size','12288','--cache-ram','0',
               '--no-warmup','-b','256','-ub','128','-fa','on','-ctk','q8_0','-ctv','q8_0',
               '--no-webui','--threads',str(min(6, os.cpu_count() or 4))]
        env = dict(os.environ)
        bypass = env.get('no_proxy') or env.get('NO_PROXY') or ''
        env['no_proxy'] = env['NO_PROXY'] = ','.join(filter(None, [bypass,'127.0.0.1','localhost']))
        srv = subprocess.Popen(cmd,cwd=exe.parent,env=dict(env,LLAMA_API_KEY=token))
        try:
            for _ in range(150):
                if srv.poll() is not None:
                    raise RuntimeError('Model service exited')
                try:
                    req = urllib.request.Request('http://127.0.0.1:18087/v1/models',
                                headers={'Authorization':'Bearer '+token})
                    with urllib.request.urlopen(req,timeout=3) as response:
                        if cfg['model'] in [x['id'] for x in json.load(response)['data']]:
                            break
                except OSError:
                    pass
                time.sleep(1)
            else:
                raise TimeoutError('Model service did not become ready')
            subprocess.run(['uv','run','--frozen','--no-sync','python','daily.py',
                    '--history',str(a.history.resolve()),'--out',str(a.out.resolve())],
                    cwd=BASE, env=dict(env,HORIZON_LOCAL_KEY=token), check=True)
        finally:
            if srv.poll() is None:
                srv.terminate()
                try:
                    srv.wait(timeout=10)
                except subprocess.TimeoutExpired:
                    srv.kill()
                    srv.wait()


if __name__=='__main__':
    run()
