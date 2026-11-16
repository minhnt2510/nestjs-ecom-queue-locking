import os

def inspect_mp4(filepath):
    with open(filepath, 'rb') as f:
        data = f.read(1024 * 1024) # 1MB
    has_audio = b'soun' in data or b'mp4a' in data
    has_video = b'vide' in data or b'avc1' in data or b'hvc1' in data
    return has_video, has_audio

folder = r'D:\COURSES\DTD\nestjs\KhoaLuanTotNghiep\client\my-app\public\uploads\videos'
for f in os.listdir(folder):
    if f.endswith('.mp4'):
        v, a = inspect_mp4(os.path.join(folder, f))
        print(f"{f}: Video={v}, Audio={a}")
