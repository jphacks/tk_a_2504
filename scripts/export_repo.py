#!/usr/bin/env python3
"""
ローカルで実行してください:
$ python3 scripts/export_repo.py
オプション:
  --zip out.zip    プロジェクト全体を out.zip にまとめる
  --root PATH      走査開始ディレクトリ (デフォルト: このスクリプトの親ディレクトリ)
"""
import os
import sys
import argparse
import zipfile

EXCLUDE_DIRS = {'.git', '__pycache__', 'venv', '.venv', '.pytest_cache', '.mypy_cache'}

def gather_files(root):
    files = []
    for dirpath, dirnames, filenames in os.walk(root):
        # 除外ディレクトリをフィルタリング
        dirnames[:] = [d for d in dirnames if d not in EXCLUDE_DIRS]
        for fn in filenames:
            # バイナリや重いファイルも含めて列挙（必要なら拡張子フィルタを追加）
            full = os.path.join(dirpath, fn)
            files.append(os.path.relpath(full, root))
    return sorted(files)

def make_zip(root, out_path):
    with zipfile.ZipFile(out_path, 'w', compression=zipfile.ZIP_DEFLATED) as z:
        for f in gather_files(root):
            z.write(os.path.join(root, f), arcname=f)

def main():
    p = argparse.ArgumentParser(description="Export project file list or zip")
    p.add_argument('--root', default=os.path.normpath(os.path.join(os.path.dirname(__file__), '..')), help='project root')
    p.add_argument('--zip', dest='zip', help='output zip filename (optional)')
    args = p.parse_args()

    root = os.path.abspath(args.root)
    if not os.path.isdir(root):
        print(f"Error: root not found: {root}", file=sys.stderr)
        sys.exit(1)

    files = gather_files(root)
    print(f"Project root: {root}")
    print(f"Files ({len(files)}):")
    for f in files:
        print(f)

    if args.zip:
        out = os.path.abspath(args.zip)
        make_zip(root, out)
        print(f"\nCreated zip: {out}")

if __name__ == '__main__':
    main()
