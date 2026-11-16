import os
import sys
import re
import time
import shutil
import random
import requests
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor, as_completed

# Hỗ trợ tiếng Việt trên Windows terminal
if sys.stdout.encoding != 'utf-8':
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
        sys.stderr.reconfigure(encoding='utf-8', errors='replace')
    except Exception:
        pass

from playwright.sync_api import sync_playwright

# ==========================================================
# CẤU HÌNH THƯ MỤC DỰ ÁN KHOALUANTOTNGHIEP
# ==========================================================
PROJECT_ROOT = Path(r"D:\COURSES\DTD\nestjs\KhoaLuanTotNghiep")
CLIENT_UPLOADS = PROJECT_ROOT / "client" / "my-app" / "public" / "uploads"
SERVER_UPLOADS = PROJECT_ROOT / "server" / "uploads"

CATEGORIES = {
    # ── 1. THỜI TRANG LỤA & ÁO DÀI (Tiệm May Lụa An Nhiên) ──
    "fashion_silk": {
        "client_folder": CLIENT_UPLOADS / "products" / "fashion_silk",
        "server_folder": SERVER_UPLOADS / "products" / "fashion_silk",
        "prefix": "silk",
        "target_count": 16,
        "description": "Đầm dạ hội lụa satin, Áo dài lụa tơ tằm thêu sen, Blazer tweed, Măng tô cashmere",
        "search_urls": [
            "https://www.pinterest.com/search/pins/?q=silk%20evening%20dress%20aesthetic",
            "https://www.pinterest.com/search/pins/?q=vietnamese%20ao%20dai%20silk%20aesthetic",
            "https://www.pinterest.com/search/pins/?q=tweed%20blazer%20jacket%20luxury%20aesthetic"
        ]
    },
    # ── 2. ĐỒ DA BESPOKE (Đồ Da Thủ Công Hồn Xưa) ──
    "leather_bespoke": {
        "client_folder": CLIENT_UPLOADS / "products" / "leather_bespoke",
        "server_folder": SERVER_UPLOADS / "products" / "leather_bespoke",
        "prefix": "leather",
        "target_count": 16,
        "description": "Giày da Oxford Bespoke khâu tay, Túi duffle da sáp, Ví da Epsom, Thắt lưng da mộc",
        "search_urls": [
            "https://www.pinterest.com/search/pins/?q=bespoke%20leather%20oxford%20shoes",
            "https://www.pinterest.com/search/pins/?q=leather%20duffle%20travel%20bag%20vintage",
            "https://www.pinterest.com/search/pins/?q=epsom%20leather%20wallet%20luxury"
        ]
    },
    # ── 3. TRANG SỨC & ĐỒNG HỒ (Trang Sức Bạc Tinh Khôi) ──
    "jewelry_watches": {
        "client_folder": CLIENT_UPLOADS / "products" / "jewelry_watches",
        "server_folder": SERVER_UPLOADS / "products" / "jewelry_watches",
        "prefix": "jewel",
        "target_count": 16,
        "description": "Đồng hồ cơ automatic sapphire, Kính mát aviator mạ vàng, Bút ký mạ vàng, Trang sức bạc S925",
        "search_urls": [
            "https://www.pinterest.com/search/pins/?q=luxury%20automatic%20watch%20aesthetic",
            "https://www.pinterest.com/search/pins/?q=gold%20aviator%20sunglasses%20luxury",
            "https://www.pinterest.com/search/pins/?q=handmade%20silver%20925%20jewelry%20minimalist"
        ]
    },
    # ── 4. TRÀ & NƯỚC HOA NICHE (Trà Hương Việt & Maison de L'Arôme) ──
    "scent_tea": {
        "client_folder": CLIENT_UPLOADS / "products" / "scent_tea",
        "server_folder": SERVER_UPLOADS / "products" / "scent_tea",
        "prefix": "scent",
        "target_count": 18,
        "description": "Nước hoa niche Santal, Nến thơm bấc gỗ, Trà sen Tây Hồ, Trà Shan Tuyết, Serum vàng 24k",
        "search_urls": [
            "https://www.pinterest.com/search/pins/?q=niche%20perfume%20bottle%20aesthetic%20luxury",
            "https://www.pinterest.com/search/pins/?q=luxury%20scented%20candle%20aesthetic",
            "https://www.pinterest.com/search/pins/?q=tea%20ceremony%20aesthetic%20teapot"
        ]
    },
    # ── 5. GỐM MỘC & DECOR SCANDI (Gốm Mộc Sài Gòn & Nordic Living) ──
    "decor_ceramics": {
        "client_folder": CLIENT_UPLOADS / "products" / "decor_ceramics",
        "server_folder": SERVER_UPLOADS / "products" / "decor_ceramics",
        "prefix": "decor",
        "target_count": 18,
        "description": "Bình gốm Wabi-Sabi nung củi, Bộ ấm chén gốm sa sành, Đèn đá Travertine, Thảm len cừu",
        "search_urls": [
            "https://www.pinterest.com/search/pins/?q=wabi%20sabi%20ceramic%20vase%20pottery",
            "https://www.pinterest.com/search/pins/?q=handmade%20ceramic%20teapot%20aesthetic",
            "https://www.pinterest.com/search/pins/?q=travertine%20stone%20lamp%20minimalist"
        ]
    },
    # ── 6. FEED: KOC REVIEWS & UNBOXING (Trang Feed mạng xã hội) ──
    "feed_reviews": {
        "client_folder": CLIENT_UPLOADS / "feed" / "koc_reviews",
        "server_folder": SERVER_UPLOADS / "feed" / "koc_reviews",
        "prefix": "rev_img",
        "target_count": 20,
        "description": "Ảnh review unboxing, feedback thực tế khách hàng & KOC trên tay sản phẩm",
        "search_urls": [
            "https://www.pinterest.com/search/pins/?q=aesthetic%20product%20unboxing%20review",
            "https://www.pinterest.com/search/pins/?q=luxury%20shopping%20haul%20aesthetic",
            "https://www.pinterest.com/search/pins/?q=fashion%20blogger%20aesthetic%20review"
        ]
    },
    # ── 7. FEED: ARTISAN WORKSHOP (Phóng sự xưởng thủ công) ──
    "artisan_stories": {
        "client_folder": CLIENT_UPLOADS / "feed" / "artisan_stories",
        "server_folder": SERVER_UPLOADS / "feed" / "artisan_stories",
        "prefix": "artisan",
        "target_count": 16,
        "description": "Ảnh hậu trường nghệ nhân dệt lụa, khâu da, làm gốm, chế tác trang sức",
        "search_urls": [
            "https://www.pinterest.com/search/pins/?q=artisan%20workshop%20craft%20making%20aesthetic",
            "https://www.pinterest.com/search/pins/?q=pottery%20studio%20aesthetic%20process",
            "https://www.pinterest.com/search/pins/?q=leather%20craft%20workshop%20hands"
        ]
    }
}

USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/124.0.0.0 Safari/537.36"
)

def init_directories():
    """Tạo đầy đủ cấu trúc thư mục uploads trong cả client và server."""
    print("=" * 75)
    print(" [1/4] KHỞI TẠO CẤU TRÚC THƯ MỤC UPLOADS TRONG DỰ ÁN")
    print("=" * 75)
    (CLIENT_UPLOADS / "videos").mkdir(parents=True, exist_ok=True)
    (SERVER_UPLOADS / "videos").mkdir(parents=True, exist_ok=True)
    print(f" [+] Thư mục client: {CLIENT_UPLOADS}")
    print(f" [+] Thư mục server: {SERVER_UPLOADS}")
    
    for key, config in CATEGORIES.items():
        config["client_folder"].mkdir(parents=True, exist_ok=True)
        config["server_folder"].mkdir(parents=True, exist_ok=True)
        print(f"  ├── {config['client_folder'].name:<18} : {config['description']}")
    print()

def extract_pins_from_url(page, url):
    """Mở Pinterest và lấy URL ảnh sản phẩm."""
    try:
        page.goto(url, wait_until="domcontentloaded", timeout=40000)
        time.sleep(2.5)
        for _ in range(2):
            page.evaluate("window.scrollBy(0, 1000)")
            time.sleep(0.8)
            
        imgs = page.evaluate('''() => {
            const list = [];
            const elements = document.querySelectorAll('img');
            for (const img of elements) {
                const src = img.src || '';
                if (src.includes('pinimg.com') && 
                    !src.includes('/60x60/') && 
                    !src.includes('/30x30/') && 
                    !src.includes('/75x75/') &&
                    !src.includes('/140x140/')) {
                    list.push(src);
                }
            }
            return list;
        }''')
        return list(dict.fromkeys(imgs))
    except Exception as e:
        print(f"     [!] Cảnh báo tải trang {url}: {e}")
        return []

def get_high_res_urls(thumb_url):
    """Nâng cấp URL sang độ phân giải gốc / 736x."""
    candidates = []
    orig = re.sub(r'/(?:\d+x|\d+x\d+)/', '/originals/', thumb_url)
    if orig != thumb_url:
        candidates.append((orig, "Original HD"))
    h736 = re.sub(r'/(?:\d+x|\d+x\d+)/', '/736x/', thumb_url)
    if h736 != thumb_url and h736 != orig:
        candidates.append((h736, "Pinterest 736x"))
    candidates.append((thumb_url, "Standard"))
    return candidates

def download_single_image(session, candidates, client_path, server_path):
    """Tải ảnh và lưu đồng thời vào cả Client và Server."""
    headers = {
        "User-Agent": USER_AGENT,
        "Referer": "https://www.pinterest.com/"
    }
    for url, quality in candidates:
        try:
            resp = session.get(url, headers=headers, timeout=12)
            ct = resp.headers.get("content-type", "").lower()
            if resp.status_code == 200 and "image" in ct and len(resp.content) > 5000:
                with open(client_path, "wb") as f:
                    f.write(resp.content)
                shutil.copy2(client_path, server_path)
                size_kb = len(resp.content) / 1024
                return True, quality, size_kb
        except Exception:
            continue
    return False, None, 0

def setup_sample_videos():
    """Chuẩn bị 5 video review / craft MP4 chuẩn cho trang feed."""
    print("=" * 75)
    print(" [2/4] THIẾT LẬP CÁC VIDEO REVIEW & PHÓNG SỰ XƯỞNG THỰC TẾ")
    print("=" * 75)
    
    # Sử dụng các video mp4 cục bộ có sẵn làm video feed
    local_source = Path(r"C:\Users\DELL\Downloads")
    target_names = [
        "silk_dress_craft.mp4",
        "leather_oxford_craft.mp4",
        "ceramic_pottery_craft.mp4",
        "tea_ceremony_viet.mp4",
        "perfume_review_koc.mp4"
    ]
    
    # Tìm file video mp4 nguồn
    available_videos = list(local_source.glob("*.mp4"))
    print(f" [+] Tìm thấy {len(available_videos)} video mp4 mẫu trong máy.")
    
    for i, target_name in enumerate(target_names):
        client_vid = CLIENT_UPLOADS / "videos" / target_name
        server_vid = SERVER_UPLOADS / "videos" / target_name
        
        # Chọn video nguồn luân phiên
        src_video = available_videos[i % len(available_videos)]
        shutil.copy2(src_video, client_vid)
        shutil.copy2(src_video, server_vid)
        size_mb = os.path.getsize(client_vid) / (1024 * 1024)
        print(f"  ├── Video: '{target_name}' [{size_mb:.2f} MB] -> /uploads/videos/{target_name}")
    print()

def main():
    print("\n" + "=" * 80)
    print("   AUTOMATION: THAY THẾ TOÀN BỘ ẢNH AI BẰNG ẢNH THỰC TẾ CHO KHOALUANTOTNGHIEP")
    print("=" * 80)
    
    # Bước 1: Khởi tạo thư mục
    init_directories()
    
    # Bước 2: Thiết lập video review
    setup_sample_videos()
    
    # Bước 3: Cào ảnh từ Pinterest
    print("=" * 75)
    print(" [3/4] CÀO VÀ TẢI ẢNH NGHỆ THUẬT TỪ PINTEREST CHO TỪNG SẢN PHẨM")
    print("=" * 75)
    
    session = requests.Session()
    stats = {}
    
    with sync_playwright() as p:
        print(" [+] Khởi động trình duyệt Playwright Chromium...")
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(user_agent=USER_AGENT)
        page.set_viewport_size({"width": 1440, "height": 900})
        
        for cat_name, config in CATEGORIES.items():
            print(f"\n >>> Đang xử lý: [{cat_name.upper()}] - {config['description']}")
            target_count = config["target_count"]
            collected_pins = []
            
            for s_url in config["search_urls"]:
                pins = extract_pins_from_url(page, s_url)
                for pin in pins:
                    if pin not in collected_pins:
                        collected_pins.append(pin)
                if len(collected_pins) >= target_count + 8:
                    break
                    
            print(f"     => Thu thập {len(collected_pins)} ghim khả dụng. Tải {target_count} ảnh sắc nét...")
            
            tasks = []
            for idx in range(1, target_count + 1):
                if idx - 1 < len(collected_pins):
                    thumb_url = collected_pins[idx - 1]
                    file_name = f"{config['prefix']}_{idx:02d}.jpg"
                    c_path = config["client_folder"] / file_name
                    s_path = config["server_folder"] / file_name
                    candidates = get_high_res_urls(thumb_url)
                    tasks.append((idx, file_name, candidates, c_path, s_path))
                    
            success_count = 0
            with ThreadPoolExecutor(max_workers=4) as executor:
                future_to_info = {
                    executor.submit(download_single_image, session, c, cp, sp): (idx, fn)
                    for idx, fn, c, cp, sp in tasks
                }
                for future in as_completed(future_to_info):
                    idx, fn = future_to_info[future]
                    try:
                        ok, q, sz = future.result()
                        if ok:
                            success_count += 1
                            print(f"     [{idx:02d}/{target_count}] '{fn}' ✓ Hoàn tất! [{q} - {sz:.1f} KB]")
                        else:
                            print(f"     [{idx:02d}/{target_count}] '{fn}' ✗ Bỏ qua (link hỏng).")
                    except Exception as e:
                        print(f"     [{idx:02d}/{target_count}] '{fn}' ✗ Lỗi: {e}")
                        
            stats[cat_name] = {
                "count": success_count,
                "target": target_count,
                "path": str(config["client_folder"])
            }
            
        browser.close()
        print("\n [+] Đã đóng trình duyệt tự động an toàn.")
        
    # Bước 4: Tổng kết
    print("\n" + "=" * 80)
    print(" [4/4] BÁO CÁO TỔNG KẾT TÀI NGUYÊN ĐÃ TẢI VÀ PHÂN LOẠI")
    print("=" * 80)
    print(f"{'Danh mục':<20} | {'Mục tiêu':<10} | {'Đã tải':<10} | {'Thư mục lưu trữ'}")
    print("-" * 80)
    total_imgs = 0
    for name, s in stats.items():
        total_imgs += s["count"]
        print(f"{name:<20} | {s['target']:<10} | {s['count']:<10} | {s['path']}")
    print("-" * 80)
    print(f" TỔNG CỘNG ĐÃ TẢI THÀNH CÔNG: {total_imgs} ẢNH CHÂN THỰC + 5 VIDEO MP4 REVIEW!")
    print("=" * 80 + "\n")

if __name__ == "__main__":
    main()
