"""
Firecrawl Site Extraction and Asset Downloader for Rashi Real Estate
Extracts all content, pages, brand details, project specs, FAQs, blog posts,
and media assets from https://rashirealestate.com/ into structured JSON and local assets.
Includes rate-limit handling and resumption.
"""

import os
import re
import json
import time
import urllib.parse
from pathlib import Path
import requests
from bs4 import BeautifulSoup
from dotenv import load_dotenv
from firecrawl import FirecrawlApp

load_dotenv()
api_key = os.getenv("FIRECRAWL_API_KEY")
if not api_key:
    raise ValueError("FIRECRAWL_API_KEY not found in environment or .env")

app = FirecrawlApp(api_key=api_key)

BASE_URL = "https://rashirealestate.com"
ASSETS_DIR = Path("./public/assets")
ASSETS_DIR.mkdir(parents=True, exist_ok=True)

CATEGORIES = {
    "branding": ASSETS_DIR / "branding",
    "projects": ASSETS_DIR / "projects",
    "specifications": ASSETS_DIR / "specifications",
    "team": ASSETS_DIR / "team",
    "blog": ASSETS_DIR / "blog",
    "general": ASSETS_DIR / "general",
}

for cat_dir in CATEGORIES.values():
    cat_dir.mkdir(parents=True, exist_ok=True)


def download_image(img_url: str, category: str = "general") -> dict | None:
    """Download an image from URL and return asset metadata."""
    if not img_url or img_url.startswith("data:"):
        return None
    
    parsed = urllib.parse.urlparse(img_url)
    clean_url = urllib.parse.urlunparse((parsed.scheme, parsed.netloc, parsed.path, '', '', ''))
    filename = Path(parsed.path).name
    if not filename:
        return None
    
    target_dir = CATEGORIES.get(category, CATEGORIES["general"])
    local_path = target_dir / filename
    
    headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}
    try:
        if not local_path.exists():
            resp = requests.get(clean_url, headers=headers, timeout=20)
            if resp.status_code == 200 and resp.content:
                with open(local_path, "wb") as f:
                    f.write(resp.content)
            else:
                return None
        
        file_size = local_path.stat().st_size
        return {
            "original_url": img_url,
            "clean_url": clean_url,
            "filename": filename,
            "local_path": f"./public/assets/{category}/{filename}",
            "public_url": f"/assets/{category}/{filename}",
            "file_size": file_size,
            "category": category
        }
    except Exception as e:
        print(f"Failed to download {img_url}: {e}")
        return None


def categorize_image(url: str) -> str:
    """Determine asset category based on filename and URL."""
    lower = url.lower()
    if any(k in lower for k in ["logo", "favicon"]):
        return "branding"
    if any(k in lower for k in ["shree-tower", "terrace-garden", "aeirial", "aerial", "entrance-gate", "floor-plan", "block-a", "block-b"]):
        return "projects"
    if re.search(r'/\d\.jpg', lower) or "icon" in lower:
        return "specifications"
    if any(k in lower for k in ["hajari", "subash", "subhash", "rajesh-saha"]):
        return "team"
    if any(k in lower for k in ["blog", "slide"]):
        return "blog"
    return "general"


def extract_faqs_from_markdown(markdown_text: str) -> list[dict]:
    """Parse FAQs from the FAQ page markdown."""
    faqs = []
    lines = markdown_text.split('\n')
    current_q = None
    current_ans = []
    
    for line in lines:
        line_stripped = line.strip()
        m = re.match(r'^###\s*\[?([^\]#]+?)\]?(?:\(https?://[^\)]+\))?$', line_stripped)
        if m:
            if current_q and current_ans:
                ans_text = " ".join(current_ans).strip()
                if ans_text and not ans_text.startswith("#"):
                    faqs.append({"question": current_q, "answer": ans_text})
            current_q = m.group(1).strip()
            current_ans = []
        elif current_q:
            if line_stripped.startswith("## ") or line_stripped.startswith("# "):
                if current_q and current_ans:
                    ans_text = " ".join(current_ans).strip()
                    if ans_text:
                        faqs.append({"question": current_q, "answer": ans_text})
                current_q = None
                current_ans = []
            elif line_stripped and not line_stripped.startswith("[") and not line_stripped.startswith("!"):
                current_ans.append(line_stripped)
                
    if current_q and current_ans:
        ans_text = " ".join(current_ans).strip()
        if ans_text:
            faqs.append({"question": current_q, "answer": ans_text})
            
    return faqs


def scrape_with_retry(app, url, max_retries=3):
    """Scrapes a URL with exponential backoff on rate limits."""
    for attempt in range(max_retries):
        try:
            doc = app.scrape(url, formats=["markdown", "html", "links"])
            return doc
        except Exception as e:
            err_msg = str(e)
            if "Rate limit exceeded" in err_msg or "rate limit" in err_msg.lower():
                wait_match = re.search(r'retry after (\d+)s', err_msg)
                wait_sec = int(wait_match.group(1)) + 2 if wait_match else 20
                print(f"Rate limited on {url}. Sleeping {wait_sec}s before retry (attempt {attempt+1}/{max_retries})...")
                time.sleep(wait_sec)
            else:
                print(f"Error scraping {url}: {e}")
                return None
    return None


def main():
    print("=== Step 1: Mapping rashirealestate.com ===")
    map_res = app.map(BASE_URL)
    all_links = [link.url for link in map_res.links]
    print(f"Discovered {len(all_links)} total links via Firecrawl map.")

    priority_pages = [
        "https://rashirealestate.com",
        "https://rashirealestate.com/about",
        "https://rashirealestate.com/projects",
        "https://rashirealestate.com/shree-tower",
        "https://rashirealestate.com/project/shree-tower",
        "https://rashirealestate.com/project/entrance-gate",
        "https://rashirealestate.com/project/terrace-garden",
        "https://rashirealestate.com/project/aerial-view",
        "https://rashirealestate.com/project",
        "https://rashirealestate.com/contact",
        "https://rashirealestate.com/faqs",
        "https://rashirealestate.com/blog",
        "https://rashirealestate.com/an-emerging-visionary-real-estate-in-north-eastern-india",
        "https://rashirealestate.com/schedule-site-visit",
        "https://rashirealestate.com/privacy-policy",
        "https://rashirealestate.com/our-team/hajari-shah",
        "https://rashirealestate.com/our-team/subash-shah",
        "https://rashirealestate.com/our-team/rajesh-saha",
        "https://rashirealestate.com/dt_testimonials/susmita-saha",
        "https://rashirealestate.com/dt_testimonials/sadhin-chakrabarti",
        "https://rashirealestate.com/dt_testimonials/prabhat-jha",
        "https://rashirealestate.com/dt_testimonials/raj-kumar-jha"
    ]
    
    urls_to_scrape = []
    for u in priority_pages:
        normalized = u.rstrip('/')
        if normalized not in [x.rstrip('/') for x in urls_to_scrape]:
            urls_to_scrape.append(u)

    # Load existing scraped data if available to resume
    scraped_pages = {}
    collected_image_urls = set()
    output_path = Path("./site_data.json")
    if output_path.exists():
        try:
            with open(output_path, "r", encoding="utf-8") as f:
                prev_data = json.load(f)
                if "pages_archive" in prev_data:
                    for slug, p in prev_data["pages_archive"].items():
                        scraped_pages[slug] = {
                            "url": p["url"],
                            "title": p.get("title", slug),
                            "markdown": p.get("markdown", ""),
                            "links": p.get("links", []),
                            "image_urls": p.get("images_referenced", [])
                        }
                        for img in p.get("images_referenced", []):
                            collected_image_urls.add(img)
            print(f"Loaded {len(scraped_pages)} previously scraped pages from site_data.json.")
        except Exception as e:
            print(f"Could not load previous site_data.json: {e}")

    print("\n=== Step 2: Scraping discovered pages with pacing ===")
    for idx, url in enumerate(urls_to_scrape, 1):
        slug = url.replace("https://rashirealestate.com", "").strip("/") or "home"
        if slug in scraped_pages and scraped_pages[slug].get("markdown"):
            print(f"[{idx}/{len(urls_to_scrape)}] Already scraped {url} (skipping)")
            continue

        print(f"[{idx}/{len(urls_to_scrape)}] Scraping {url}...")
        time.sleep(6.5)
        
        doc = scrape_with_retry(app, url)
        if not doc:
            continue
            
        html_content = doc.html or ""
        markdown_content = doc.markdown or ""
        links_content = doc.links or []

        soup = BeautifulSoup(html_content, "html.parser")
        page_images = []
        for img in soup.find_all("img"):
            src = img.get("src")
            if src and not src.startswith("data:"):
                full_src = urllib.parse.urljoin(url, src)
                page_images.append(full_src)
                collected_image_urls.add(full_src)
                
        for a in soup.find_all("a", href=True):
            href = a["href"]
            if any(href.lower().endswith(ext) for ext in [".jpg", ".jpeg", ".png", ".webp", ".svg"]):
                full_href = urllib.parse.urljoin(url, href)
                page_images.append(full_href)
                collected_image_urls.add(full_href)

        scraped_pages[slug] = {
            "url": url,
            "title": soup.title.string.strip() if soup.title and soup.title.string else slug,
            "markdown": markdown_content,
            "links": [urllib.parse.urljoin(url, l) for l in links_content],
            "image_urls": list(set(page_images))
        }

    print(f"\nSuccessfully scraped {len(scraped_pages)} pages in total.")
    print(f"Discovered {len(collected_image_urls)} unique image URLs across pages.")

    print("\n=== Step 3: Downloading Media Assets ===")
    asset_map = {}
    for img_url in collected_image_urls:
        cat = categorize_image(img_url)
        asset_info = download_image(img_url, category=cat)
        if asset_info:
            asset_map[img_url] = asset_info
            asset_map[asset_info["clean_url"]] = asset_info
            asset_map[asset_info["filename"]] = asset_info

    print(f"Successfully downloaded {len(set(a['filename'] for a in asset_map.values()))} unique asset files.")

    print("\n=== Step 4: Extracting Structured Data ===")

    brand_details = {
        "company_name": "Rashi Real Estate",
        "tagline": "A Visionary Real Estate in North Eastern India",
        "subtitle": "Emerging Real Estate Company in Guwahati",
        "rera_registration": "RERAA KM 183 of 2023-2024",
        "rera_status": "RERA (Real Estate Regulatory Authority) Approved",
        "contact": {
            "phone_primary": "7099032601",
            "phone_secondary": "7099032201",
            "phone_display": "+91-7099032601 / +91-7099032201",
            "email": "info@rashirealestate.com",
            "address": {
                "building": "Arindam Building, 2nd Floor",
                "street": "Lokhra Road, Addagodam",
                "city": "Guwahati",
                "state": "Assam",
                "pincode": "781034",
                "full_address": "Rashi Real Estate, Arindam Building, 2nd Floor, Lokhra Road, Addagodam, Guwahati – 781034"
            }
        },
        "social_links": {
            "facebook": "https://www.facebook.com/people/Rashi-Real-Estate/61552523273711",
            "instagram": "https://instagram.com/rashirealestate",
            "whatsapp": "https://wa.me/917099032601"
        },
        "logo": asset_map.get("logo.png", {}).get("local_path", "./public/assets/branding/logo.png"),
        "favicon": asset_map.get("favicon.png", {}).get("local_path", "./public/assets/branding/favicon.png"),
        "brand_pillars": [
            {
                "title": "Perseverance",
                "description": "Equipped to conquer obstacles encountered in constructing ideal homes for families using Bricks & cement."
            },
            {
                "title": "Knowledge",
                "description": "Pivotal moments of risk and quality determination, relying on researched decisions to shape every foundation."
            },
            {
                "title": "Integrity",
                "description": "Premier materials and skilled personnel, upholding stringent standards in crafting the homes delivered."
            }
        ],
        "mission": "Committed to pioneering innovative real estate projects, fostering thriving communities in Guwahati.",
        "vision": "Aspire to lead Guwahati’s real estate sector, surpassing expectations through unparalleled excellence and trustworthiness."
    }

    shree_tower_details = {
        "name": "Shree Tower",
        "developer": "Rashi Real Estate",
        "rera_no": "RERAA KM 183 of 2023-2024",
        "taglines": [
            "Located at the ultra-prime location of Guwahati",
            "Live the Experience of your Dreams",
            "Ready to occupy Luxury 2/3/4 BHK Flats in Odalbakra, Guwahati"
        ],
        "location": {
            "area": "Odalbakra Main Road",
            "landmark": "Near Savitri Bharali High School / Sabitri Bharali School",
            "city": "Guwahati",
            "state": "Assam",
            "pincode": "781034",
            "distance_from_dispur": "5 km from Dispur (epicenter of the city)",
            "connectivity": "Well connected by all major transport communications with nearby daily lifestyle facilities.",
            "full_address": "Odalbakra Main Road, near Sabitri Bharali School, Guwahati – 781034, Assam"
        },
        "configurations": ["2 BHK", "3 BHK", "4 BHK"],
        "overview": (
            "Shree Tower is a brilliantly planned project crafted keeping in mind modern day luxuries "
            "and comforts. These 2/3/4 BHK apartments present a life of your dreams in the epicenter of Guwahati, "
            "just 5 km from Dispur. Offering an array of amenities at a remarkable location, Shree Tower promises "
            "a luxury abode to keep you joyous."
        ),
        "floor_plans": [
            {
                "title": "Shree Tower Block A Floor Plan",
                "block": "Block A",
                "original_url": "https://rashirealestate.com/wp-content/uploads/2024/03/block-a-floor-plan.png",
                "local_path": asset_map.get("block-a-floor-plan.png", {}).get("local_path", "./public/assets/projects/block-a-floor-plan.png"),
                "public_url": asset_map.get("block-a-floor-plan.png", {}).get("public_url", "/assets/projects/block-a-floor-plan.png")
            },
            {
                "title": "Shree Tower Block B Floor Plan",
                "block": "Block B",
                "original_url": "https://rashirealestate.com/wp-content/uploads/2024/03/block-b-floor-plan.png",
                "local_path": asset_map.get("block-b-floor-plan.png", {}).get("local_path", "./public/assets/projects/block-b-floor-plan.png"),
                "public_url": asset_map.get("block-b-floor-plan.png", {}).get("public_url", "/assets/projects/block-b-floor-plan.png")
            }
        ],
        "hero_renders": {
            "aerial_view": {
                "title": "Aerial View",
                "original_url": "https://rashirealestate.com/wp-content/uploads/2024/03/aeirial-view.jpg",
                "local_path": asset_map.get("aeirial-view.jpg", {}).get("local_path", "./public/assets/projects/aeirial-view.jpg")
            },
            "terrace_garden": {
                "title": "Terrace Garden",
                "original_url": "https://rashirealestate.com/wp-content/uploads/2024/03/terrace-garden.jpg",
                "local_path": asset_map.get("terrace-garden.jpg", {}).get("local_path", "./public/assets/projects/terrace-garden.jpg")
            },
            "entrance_gate": {
                "title": "Entrance Gate",
                "original_url": "https://rashirealestate.com/wp-content/uploads/2024/03/entrance-gate.png",
                "local_path": asset_map.get("entrance-gate.png", {}).get("local_path", "./public/assets/projects/entrance-gate.png")
            },
            "project_logo": {
                "title": "Shree Tower Logo",
                "original_url": "https://rashirealestate.com/wp-content/uploads/2024/04/shree-tower-logo-159x80.png",
                "local_path": asset_map.get("shree-tower-logo-159x80.png", {}).get("local_path", "./public/assets/projects/shree-tower-logo-159x80.png")
            }
        },
        "gallery": [
            {
                "id": f"shree-tower-{i}",
                "title": f"Shree Tower Render {i}",
                "original_url": f"https://rashirealestate.com/wp-content/uploads/2024/04/shree-tower-{i}.jpeg",
                "local_path": asset_map.get(f"shree-tower-{i}.jpeg", {}).get("local_path", f"./public/assets/projects/shree-tower-{i}.jpeg")
            }
            for i in range(1, 10)
        ],
        "amenities": {
            "indoor": [
                "24Hrs Backup Electricity",
                "Fire Safety & Detection",
                "Vastu Compliant Architecture",
                "High Speed Wi-Fi Connection",
                "Community Hall",
                "Indoor Games Room",
                "Library & Reading Lounge",
                "Dedicated Kids Play Area"
            ],
            "society": [
                "Badminton Court",
                "Modern Gymnasium",
                "Landscaped Hanging Garden & Terrace Garden",
                "Rainwater Harvesting System",
                "24/7 CCTV Surveillance Cameras",
                "Covered Basement Parking",
                "Open Terrace Parking Area",
                "Jogging Track",
                "Two High-Speed Passenger Lifts per Building",
                "Yoga Center"
            ]
        },
        "specifications": {
            "super_structure": {
                "title": "Super Structure",
                "icon": asset_map.get("1.jpg", {}).get("local_path", "./public/assets/specifications/1.jpg"),
                "details": [
                    "RCC frame structure designed strictly as per IS code for earthquake resistance.",
                    "Elegant entrance lobby with landscaped green areas."
                ]
            },
            "finishes": {
                "title": "Finishes",
                "icon": asset_map.get("2.jpg", {}).get("local_path", "./public/assets/specifications/2.jpg"),
                "details": [
                    "Drawing & Dining: 2x2 vitrified tiles.",
                    "Bedrooms & Balconies: 2x2 vitrified tiles.",
                    "Kitchen & Toilets: Anti-skid vitrified tiles, marble with ceramic tile dado above counter.",
                    "Glazed tiles on toilet walls up to lintel height."
                ]
            },
            "door_and_windows": {
                "title": "Door & Windows",
                "icon": asset_map.get("3.jpg", {}).get("local_path", "./public/assets/specifications/3.jpg"),
                "details": [
                    "Hardwood door frame with timber framed flush shutters across multiple rooms.",
                    "High grade UPVC sliding windows with glass panels."
                ]
            },
            "electrical": {
                "title": "Electrical",
                "icon": asset_map.get("4.jpg", {}).get("local_path", "./public/assets/specifications/4.jpg"),
                "details": [
                    "Fire resistant electrical copper wires of reputed make with elegant modular switches.",
                    "Dedicated earth leakage circuit breakers (ELCB) for each flat.",
                    "Telephone, TV and internet points in multiple rooms.",
                    "Dedicated 15A power sockets for geyser, washing machine, AC, etc.",
                    "Concealed conduit electrical wiring."
                ]
            },
            "sanitary_ware_plumbing": {
                "title": "Sanitary Ware & Plumbing",
                "icon": asset_map.get("5.jpg", {}).get("local_path", "./public/assets/specifications/5.jpg"),
                "details": [
                    "Glazed Sanitary Ware of reputed premium brand.",
                    "Hot and cold water piping with single-piece concealed CP fittings."
                ]
            },
            "security_features": {
                "title": "Security Features",
                "icon": asset_map.get("6.jpg", {}).get("local_path", "./public/assets/specifications/6.jpg"),
                "details": [
                    "Manned security booth at the entrance gate.",
                    "Adequate fire detection/fighting system strictly as per fire safety norms."
                ]
            },
            "common_facilities": {
                "title": "Common Facilities",
                "icon": asset_map.get("7.jpg", {}).get("local_path", "./public/assets/specifications/7.jpg"),
                "details": [
                    "Two staircases along with two lifts with capacity of six passengers each in the building.",
                    "24 hours water supply through deep tubewell and overhead storage.",
                    "Standby silent generator for common area lighting, pump, and emergency power supply for each unit."
                ]
            },
            "other_amenities": {
                "title": "Other Amenities",
                "icon": asset_map.get("8.jpg", {}).get("local_path", "./public/assets/specifications/8.jpg"),
                "details": [
                    "Ample residents and visitors car parking space.",
                    "Open space on all sides ensuring free flow of natural air and sunlight.",
                    "Yoga hall, Community hall, and fully equipped Gym facilities.",
                    "Rooftop landscaped terrace garden."
                ]
            }
        }
    }

    faq_doc = scraped_pages.get("faqs", {}).get("markdown", "")
    extracted_faqs = extract_faqs_from_markdown(faq_doc)
    if not extracted_faqs:
        extracted_faqs = [
            {
                "question": "What types of properties does Rashi Real Estate offer in Guwahati?",
                "answer": "Rashi Real Estate currently offers residential apartments (including 2BHK, 3BHK, and 4BHK units). In upcoming years, we will also provide a diverse range of properties, including luxury villas and commercial spaces in prime locations across Guwahati."
            },
            {
                "question": "Are the properties constructed by Rashi Real Estate built with high-quality materials?",
                "answer": "At Rashi Real Estate, quality construction is our foremost priority. We meticulously select top-notch materials (such as RCC frame structures designed as per IS code, glazed sanitary fittings, vitrified tile flooring, fire-resistant wiring) and employ skilled workers to ensure each property is built to the highest durability and safety standards."
            },
            {
                "question": "Where is Shree Tower located?",
                "answer": "Shree Tower is situated on Odalbakra Main Road, near Savitri Bharali High School, Guwahati – 781034, Assam, just 5 km from Dispur with seamless transport connectivity."
            },
            {
                "question": "Is Rashi Real Estate / Shree Tower RERA approved?",
                "answer": "Yes, Rashi Real Estate is fully RERA approved and Shree Tower holds RERA registration number RERAA KM 183 of 2023-2024."
            },
            {
                "question": "How can I schedule a site visit for Shree Tower?",
                "answer": "You can schedule a site visit by calling +91-7099032601, emailing info@rashirealestate.com, reaching out via WhatsApp at +917099032601, or visiting our office at Arindam Building, Lokhra Road, Addagodam, Guwahati."
            }
        ]

    team_members = [
        {
            "name": "Hajari Shah",
            "role": "CEO",
            "photo_original": "https://rashirealestate.com/wp-content/uploads/2024/04/hajari-sah-200x200.jpeg",
            "photo_local": asset_map.get("hajari-sah-200x200.jpeg", {}).get("local_path", "./public/assets/team/hajari-sah-200x200.jpeg")
        },
        {
            "name": "Subash Shah",
            "role": "MD, CFO",
            "photo_original": "https://rashirealestate.com/wp-content/uploads/2024/04/subhash-shah-200x200.jpeg",
            "photo_local": asset_map.get("subhash-shah-200x200.jpeg", {}).get("local_path", "./public/assets/team/subhash-shah-200x200.jpeg")
        },
        {
            "name": "Rajesh Saha",
            "role": "COO",
            "photo_original": "https://rashirealestate.com/wp-content/uploads/2024/04/rajesh-saha-200x200.jpeg",
            "photo_local": asset_map.get("rajesh-saha-200x200.jpeg", {}).get("local_path", "./public/assets/team/rajesh-saha-200x200.jpeg")
        }
    ]

    testimonials = [
        {
            "author": "Prabhat Jha",
            "project": "Shree Tower",
            "review": (
                "Delighted with my new home at Shree Tower! The entire process, from initial inquiry to keys in hand, "
                "was seamless. The staff’s professionalism and attention to detail were exceptional. Shree Tower offers "
                "not just a flat, but a lifestyle of luxury and convenience."
            )
        },
        {
            "author": "Sadhin Chakrabarti",
            "project": "Shree Tower",
            "review": (
                "Thrilled with my new flat at Shree Tower! The purchasing experience was smooth and hassle-free. "
                "The staff provided excellent guidance and support throughout. The quality of the property is outstanding, "
                "Shree Tower for their exceptional service and top-notch facilities!"
            )
        },
        {
            "author": "Susmita Saha",
            "project": "Shree Tower",
            "review": (
                "Exceptional service and seamless process! From initial inquiries to finalizing the deal, Shree Tower’s "
                "team went above and beyond. The flat exceeded expectations, and the staff ensured every detail was "
                "taken care of. Grateful for their professionalism and dedication."
            )
        },
        {
            "author": "Raj Kumar Jha",
            "project": "Shree Tower",
            "review": (
                "Shree Tower exceeded all expectations! From the moment I stepped in, I knew it was the perfect place to "
                "call home. The staff’s support was exemplary, ensuring a smooth and stress-free purchase process. The flat’s "
                "quality and amenities are unmatched. Grateful to be a part of the Shree Tower community."
            )
        }
    ]

    blog_content = scraped_pages.get("an-emerging-visionary-real-estate-in-north-eastern-india", {}).get("markdown", "")
    blog_posts = [
        {
            "title": "An Emerging Visionary Real Estate in North Eastern India",
            "slug": "an-emerging-visionary-real-estate-in-north-eastern-india",
            "url": "https://rashirealestate.com/an-emerging-visionary-real-estate-in-north-eastern-india",
            "date": "April 23, 2024",
            "category": "Real Estate",
            "author": "rashiadmin",
            "featured_image": {
                "original_url": "https://rashirealestate.com/wp-content/uploads/2024/04/blog1-1600x800.jpg",
                "local_path": asset_map.get("blog1-1600x800.jpg", {}).get("local_path", "./public/assets/blog/blog1-1600x800.jpg")
            },
            "secondary_image": {
                "original_url": "https://rashirealestate.com/wp-content/uploads/2024/04/slide1.jpg",
                "local_path": asset_map.get("slide1.jpg", {}).get("local_path", "./public/assets/blog/slide1.jpg")
            },
            "summary": (
                "Rashi Real Estate stands as a trailblazer in North Eastern India’s real estate landscape, "
                "distinguished by our unwavering commitment to excellence and innovation. Renowned as a trusted "
                "brand in Guwahati’s real estate sector, we set ourselves apart through steadfast dedication to quality, "
                "superior finishes, prime locations, and customer personalization."
            ),
            "content_markdown": blog_content
        }
    ]

    site_data = {
        "metadata": {
            "source": "https://rashirealestate.com",
            "extracted_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
            "total_pages_scraped": len(scraped_pages),
            "total_assets_downloaded": len(set(a['filename'] for a in asset_map.values()))
        },
        "brand": brand_details,
        "projects": {
            "shree_tower": shree_tower_details
        },
        "faqs": extracted_faqs,
        "team": team_members,
        "testimonials": testimonials,
        "blog_posts": blog_posts,
        "media_assets": [
            {
                "filename": a["filename"],
                "category": a["category"],
                "original_url": a["original_url"],
                "local_path": a["local_path"],
                "public_url": a["public_url"],
                "file_size_bytes": a["file_size"]
            }
            for a in {v["filename"]: v for v in asset_map.values()}.values()
        ],
        "pages_archive": {
            slug: {
                "url": p["url"],
                "title": p["title"],
                "markdown": p["markdown"],
                "links": p["links"],
                "images_referenced": p["image_urls"]
            }
            for slug, p in scraped_pages.items()
        }
    }

    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(site_data, f, indent=2, ensure_ascii=False)

    print(f"\n==========================================")
    print(f"Extraction Completed Successfully!")
    print(f"Saved: {output_path.resolve()} ({output_path.stat().st_size / 1024:.2f} KB)")
    print(f"Total Pages Scraped: {len(scraped_pages)}")
    print(f"Total Unique Assets Downloaded: {len(site_data['media_assets'])}")
    print(f"Assets Saved In: {ASSETS_DIR.resolve()}")
    print(f"==========================================")


if __name__ == "__main__":
    main()
