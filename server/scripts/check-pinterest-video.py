import requests
import json
import re

headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Accept-Language': 'vi,en;q=0.9',
}

url = 'https://www.pinterest.com/resource/BaseSearchResource/get/'
params = {
    'source_url': '/search/pins/?q=review%20dam%20lua',
    'data': json.dumps({
        'options': {
            'query': 'review sản phẩm lụa',
            'scope': 'pins'
        },
        'context': {}
    })
}
r = requests.get(url, params=params, headers=headers)
print("Status:", r.status_code)
try:
    data = r.json()
    results = data.get('resource_response', {}).get('data', {}).get('results', [])
    print(f"Results: {len(results)}")
    for item in results:
        videos = item.get('videos', {})
        if videos and 'video_list' in videos:
            vl = videos['video_list']
            print("Video list formats:", vl.keys())
            for k, v in vl.items():
                print(f"  {k} -> {v.get('url')}")
            break
except Exception as e:
    print("Error:", e)
