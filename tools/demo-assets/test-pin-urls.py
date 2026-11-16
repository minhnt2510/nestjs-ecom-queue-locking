import requests

u = "https://v1.pinimg.com/videos/iht/hls/78/63/fb/7863fb8a1b8d0771b5604f9e9b255aae_audio.m3u8"
r = requests.get(u)
print(r.text)
