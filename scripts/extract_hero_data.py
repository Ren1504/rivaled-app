#!/usr/bin/env python3
import os
import sys
import re
import json
import time
import argparse
import urllib.request
import urllib.parse
from bs4 import BeautifulSoup
import cloudscraper

# Global List of heroes matching marvelRivalsData.ts
HEROES_LIST = [
    "Adam Warlock", "Angela", "Black Cat", "Black Panther", "Black Widow",
    "Blade", "Captain America", "Cloak & Dagger", "Cyclops", "Daredevil",
    "Deadpool", "Devil Dinosaur", "Doctor Strange", "Elsa Bloodstone", "Emma Frost",
    "Gambit", "Groot", "Hawkeye", "Hela", "Hulk", "Human Torch", "Invisible Woman",
    "Iron Fist", "Iron Man", "Jeff the Land Shark", "Loki", "Luna Snow", "Magik",
    "Magneto", "Mantis", "Mister Fantastic", "Moon Knight", "Namor", "Peni Parker",
    "Phoenix", "Psylocke", "Rocket Raccoon", "Rogue", "Scarlet Witch", "Spider-Man",
    "Squirrel Girl", "Star-Lord", "Storm", "The Punisher", "The Thing", "Thor",
    "Ultron", "Venom", "White Fox", "Winter Soldier", "Wolverine",
    "Gorr the God Butcher", "Jubilee", "The Hood", "Nightcrawler"
]

def clean_html_text(text):
    if not text:
        return ""
    text = re.sub(r'<[^>]+>', '', text)
    text = text.replace('&nbsp;', ' ').replace('&amp;', '&').replace('\n', ' ').strip()
    text = text.replace('‘', "'").replace('’', "'").replace('“', '"').replace('”', '"')
    text = re.sub(r'\s+', ' ', text)
    return text

def sanitize_slug(name):
    return name.lower().strip() \
        .replace(' & ', '-and-') \
        .replace(' ', '-') \
        .replace('.', '') \
        .replace("'", "") \
        .replace('"', "")

def squash_name(name):
    """'Cloak & Dagger' and 'CLOAK&DAGGER' -> 'cloak&dagger' (for matching hero names)."""
    return ''.join(name.lower().split())

def download_image(url, dest_path):
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'})
        with urllib.request.urlopen(req, timeout=15) as response:
            with open(dest_path, 'wb') as f:
                f.write(response.read())
        return True
    except Exception as e:
        print(f"  Failed to download image {url}: {e}")
        return False

def title_case(text):
    """'THREE-SWORD STYLE' -> 'Three-Sword Style' (official site lists names in capitals)."""
    small = {'of', 'the', 'and', 'a', 'an', 'in', 'on', 'to', 'for'}
    words = text.lower().split(' ')
    out = []
    for i, w in enumerate(words):
        if i > 0 and w in small:
            out.append(w)
        else:
            out.append('-'.join(p[:1].upper() + p[1:] for p in w.split('-')))
    return ' '.join(out)


# Mouse-button icons on the official site, by file name prefix
MOUSE_ICON_KEYS = {'sbzj_': 'Left Click', 'sbyj_': 'Right Click'}


def ability_key(li):
    """Reads the key label of an ability card: text (Q, E, SHIFT, PASSIVE...) or a mouse icon."""
    tag = li.find('p', class_='tag1')
    if not tag:
        return 'Passive'
    img = tag.find('img')
    if img and img.get('src'):
        for prefix, key in MOUSE_ICON_KEYS.items():
            if prefix in img['src']:
                return key
    text = tag.get_text(strip=True)
    return 'Passive' if text.upper() == 'PASSIVE' else text


# ==========================================
# ABILITIES EXTRACTION
# ==========================================
def extract_abilities(hero_name, root_dir):
    """Adds the hero's abilities to marvelRivalsAbilities.ts and saves icons to <root>/ability_images/<slug>/.
    Icons must then be uploaded to ImageKit (ability_images/<slug>/) - Ability mode loads them from there."""
    print(f"\n=== EXTRACTING ABILITIES FOR {hero_name.upper()} ===")
    base = 'https://www.marvelrivals.com/heroes/'
    list_url = base + 'index.html?heroId=0'
    print(f"Fetching hero list page from: {list_url}")
    try:
        req = urllib.request.Request(list_url, headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'})
        with urllib.request.urlopen(req, timeout=15) as response:
            html = response.read().decode('utf-8')
    except Exception as e:
        print(f"Error fetching hero list page: {e}")
        return

    # The list has two links per hero; the one with a real href points at the detail page
    soup_list = BeautifulSoup(html, 'html.parser')
    detail_url = None
    avatar_url = None
    # Compare without spaces: the site lists "CLOAK&DAGGER"
    wanted = squash_name(hero_name)
    for a in soup_list.find_all('a', attrs={'data-name': lambda x: x and squash_name(x) == wanted}):
        href = a.get('data-url') or a.get('href') or ''
        if href and not href.startswith('javascript'):
            detail_url = urllib.parse.urljoin(base, href)
            img = a.find('img')
            if img and img.get('src'):
                avatar_url = urllib.parse.urljoin(base, img['src'])
            break

    if not detail_url:
        print(f"Could not find detail page URL for hero '{hero_name}' on the official site.")
        print("Please check the spelling of the hero's name.")
        return

    hero_slug = sanitize_slug(hero_name)

    # Download hero avatar if missing (the official avatar is small; replace it with a better portrait if you have one)
    if avatar_url:
        # The app loads avatars as 224px WebP (see getHeroImage in frontend/src/lib/heroes.ts)
        avatar_path = os.path.join(root_dir, 'frontend', 'public', 'hero-icons', f"{hero_slug}_avatar.webp")
        if not os.path.exists(avatar_path):
            print(f"Downloading hero avatar from: {avatar_url}")
            os.makedirs(os.path.dirname(avatar_path), exist_ok=True)
            tmp_path = avatar_path[:-5] + ".download"
            if download_image(avatar_url, tmp_path):
                from PIL import Image
                with Image.open(tmp_path) as im:
                    im.thumbnail((224, 224), Image.LANCZOS)
                    im.save(avatar_path, "WEBP", quality=82, method=6)
                os.remove(tmp_path)
        else:
            print("Hero avatar already exists.")

    print(f"Found detail page URL: {detail_url}")
    try:
        req = urllib.request.Request(detail_url, headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'})
        with urllib.request.urlopen(req, timeout=15) as response:
            detail_html = response.read().decode('utf-8')
    except Exception as e:
        print(f"Error fetching detail page: {e}")
        return

    # Layout: <div class="skill-info"><h5>NORMAL ATTACK|ABILITIES</h5><ul><li>...</li></ul></div>
    # Team-up blocks have the extra class "lx-info" and are skipped.
    soup = BeautifulSoup(detail_html, 'html.parser')
    icon_dir = os.path.join(root_dir, 'ability_images', hero_slug)
    os.makedirs(icon_dir, exist_ok=True)

    found = []  # (name text, icon url, key)
    for block in soup.find_all('div', class_='skill-info'):
        if 'lx-info' in (block.get('class') or []):
            continue
        for li in block.find_all('li'):
            name_tag = li.find('p', class_='tag2')
            img = li.find('div', class_='img')
            img = img.find('img') if img else None
            if name_tag and img and img.get('src'):
                found.append((name_tag.get_text(' ', strip=True), img['src'], ability_key(li)))

    # Older hero pages (e.g. Black Widow, Cloak & Dagger) use a table instead. Each row starts with a type:
    # 0 hero, 1 normal attack, 2 ability, 3 passive, 4 team-up (skipped). The key sits in a nested "Key" row.
    if not found:
        for table in soup.find_all('table', class_='table-imgs'):
            body = table.find('tbody') or table
            for tr in body.find_all('tr', recursive=False):
                tds = tr.find_all('td', recursive=False)
                if len(tds) < 3 or tds[0].get_text(strip=True) not in ('1', '2', '3'):
                    continue
                img = tds[2].find('img')
                if not img or not img.get('src'):
                    continue
                key = 'Passive' if tds[0].get_text(strip=True) == '3' else ''
                for row in tr.find_all('tr'):
                    cells = row.find_all('td')
                    if len(cells) >= 2 and cells[0].get_text(strip=True).lower() == 'key':
                        key = cells[1].get_text(' ', strip=True)
                key = 'Passive' if key.upper() == 'PASSIVE' else key
                found.append((tds[1].get_text(' ', strip=True), img['src'], key))

    parsed_abilities = []
    for raw_name, src, key in found:
        name = title_case(clean_html_text(raw_name))
        slug = sanitize_slug(name)
        if any(a['slug'] == slug for a in parsed_abilities):
            continue  # shared abilities (e.g. Cloak & Dagger's Eternal Bond) are listed once per form
        icon_url = urllib.parse.urljoin(base, src)
        print(f"Found Ability: {name}  [{key}]")
        dest_path = os.path.join(icon_dir, f"{slug}.png")
        if not os.path.exists(dest_path):
            download_image(icon_url, dest_path)
        parsed_abilities.append({"name": name, "slug": slug, "button": key})

    if not parsed_abilities:
        print("No abilities found on the detail page (the site layout may have changed).")
        return
    print(f"Successfully parsed {len(parsed_abilities)} abilities. Icons saved to {icon_dir}")

    # Sync marvelRivalsAbilities.ts (only the fields Ability mode uses)
    ts_path = os.path.join(root_dir, 'frontend', 'src', 'data', 'marvelRivalsAbilities.ts')
    with open(ts_path, 'r', encoding='utf-8') as f:
        ts_content = f.read()
    start_str = 'export const heroAbilitiesData: HeroAbilitiesDatabase = '
    start_idx = ts_content.find(start_str)
    if start_idx == -1:
        print(f"Could not find heroAbilitiesData in {ts_path}")
        return
    json_part = ts_content[start_idx + len(start_str):].strip().rstrip(';')
    db_data = json.loads(json_part)
    # Ability mode looks heroes up by their name in capitals; drop older spellings of this hero first
    for old_key in [k for k in db_data if squash_name(k) == wanted]:
        del db_data[old_key]
    db_data[hero_name.upper()] = parsed_abilities
    sorted_db = {k: db_data[k] for k in sorted(db_data.keys())}
    with open(ts_path, 'w', encoding='utf-8') as f:
        f.write(ts_content[:start_idx + len(start_str)] + json.dumps(sorted_db, indent=1, ensure_ascii=False) + ';\n')
    print(f"Updated {ts_path}")
    print(f"Next: upload {icon_dir} to ImageKit folder /ability_images/{hero_slug}/")

# ==========================================
# QUOTES EXTRACTION
# ==========================================
def extract_quotes(hero_name, root_dir):
    print(f"\n=== EXTRACTING QUOTES FOR {hero_name.upper()} ===")
    
    # 1. Fetch Fandom Wiki page using cloudscraper
    scraper = cloudscraper.create_scraper(browser={
        'browser': 'chrome',
        'platform': 'windows',
        'mobile': False
    })
    
    url_name = urllib.parse.quote(hero_name.replace(" ", "_"))
    url = f"https://marvelrivals.fandom.com/wiki/{url_name}/Quotes"
    
    print(f"Fetching quotes from: {url}")
    try:
        resp = scraper.get(url, timeout=25)
        if resp.status_code == 404:
            print(f"Quotes page not found (404) on Fandom for {hero_name}")
            return
        if resp.status_code != 200:
            print(f"Failed to fetch quotes: HTTP {resp.status_code}")
            return
    except Exception as e:
        print(f"Error fetching Fandom wiki: {e}")
        return

    soup = BeautifulSoup(resp.text, 'html.parser')
    main_content = soup.find('div', {'class': 'mw-parser-output'})
    if not main_content:
        print("No main Fandom content parser output div found.")
        return

    EXCLUDED_SECTIONS = [
        'points of interest', 'mission-specific', 'easter eggs', 'unused', 'removed', 'call-outs', 'communication'
    ]

    def is_valid_dialogue(q_text):
        q_clean = q_text.strip()
        if len(q_clean) < 4:
            return False
        # Exclude common noise sounds and audio URLs
        if re.match(r'^(ugh|aah|gah|paf|pew|thwip|oof|grr|ha|haha|mrrr)!*$', q_clean, re.IGNORECASE):
            return False
        if 'specific maps' in q_clean.lower() or 'voice actress' in q_clean.lower() or 'audio' in q_clean.lower():
            return False
        if q_clean.startswith('http://') or q_clean.startswith('https://') or q_clean.startswith('//') or q_clean.startswith('File:'):
            return False
        if 'fandom.com/wiki/File:' in q_clean or '.ogg' in q_clean.lower() or '.wav' in q_clean.lower():
            return False
        return True

    quotes_data = []
    
    # Simple table-based parsing
    tables = main_content.find_all('table', {'class': 'article-table'})
    for table in tables:
        prev_h = table.find_previous(['h2', 'h3'])
        sec_name = prev_h.get_text(strip=True).replace('[edit]', '').replace('[source]', '') if prev_h else "Chatter"
        
        if any(ex in sec_name.lower() for ex in EXCLUDED_SECTIONS):
            continue

        rows = table.find_all('tr')
        current_condition = sec_name

        for row in rows:
            tds = row.find_all(['td', 'th'])
            if not tds or tds[0].name == 'th':
                continue

            if len(tds) >= 2:
                col0 = tds[0].get_text().strip()
                col1 = tds[1].get_text().strip()

                if col0 and len(col0) < 60 and not col0.startswith('http'):
                    col0_clean = ' '.join(col0.split())
                    if col0_clean and not col0_clean.startswith('Translation:'):
                        current_condition = col0_clean

                # Also search for links/lis inside col1
                lis = tds[1].find_all('li')
                lines = [li.get_text().strip() for li in lis] if lis else col1.split('\n')
                
                for line in lines:
                    line = line.strip()
                    if not line or line.startswith('Translation:') or line.startswith('Audio'):
                        continue
                    
                    # Clean line from brackets, parentheses, speaker prefixes
                    line_clean = re.sub(r'\s*\([^)]*\)', '', line).strip('"`“’ ')
                    line_clean = re.sub(r'\[.*?\]', '', line_clean).strip()
                    
                    # Strip speaker prefix (e.g. "Speaker: Quote" or "Speaker Name - Quote")
                    line_clean = re.sub(r'^[A-Za-z0-9\s\.\-—\']+:\s*', '', line_clean).strip()
                    
                    if is_valid_dialogue(line_clean):
                        clue = current_condition if current_condition else sec_name
                        # Exclude map-specific clues
                        if 'specific maps' in clue.lower():
                            continue
                        # Anonymize hero name in clue
                        clue_clean = re.sub(re.escape(hero_name), 'Hero', clue, flags=re.IGNORECASE).strip()
                        
                        is_interaction = "interaction" in sec_name.lower() or "interaction" in clue_clean.lower()
                        
                        quotes_data.append({
                            "quote": line_clean,
                            "character": hero_name,
                            "clue": clue_clean,
                            "type": "interaction" if is_interaction else "chatter"
                        })

    # Deduplicate
    unique_quotes = []
    seen = set()
    for q in quotes_data:
        key = (q['quote'].lower(), q['clue'])
        if key not in seen:
            seen.add(key)
            unique_quotes.append(q)

    print(f"Extracted {len(unique_quotes)} clean, unique quotes.")
    
    # Sync marvelRivalsQuotes.json: [quote, character, clue, type (0 = chatter, 1 = interaction)]
    json_path = os.path.join(root_dir, 'frontend', 'src', 'data', 'marvelRivalsQuotes.json')
    with open(json_path, 'r', encoding='utf-8') as f:
        db_quotes = json.load(f)
    db_quotes = [q for q in db_quotes if q[1].lower() != hero_name.lower()]
    seen_norm = {re.sub(r'[^a-z]', '', q[0].lower()) for q in db_quotes}
    added = 0
    for q in unique_quotes:
        norm = re.sub(r'[^a-z]', '', q['quote'].lower())
        # Same rules as the main quote list: no near-duplicates, nothing of 3 words or fewer
        if len(q['quote'].split()) <= 3 or norm in seen_norm:
            continue
        seen_norm.add(norm)
        db_quotes.append([q['quote'], q['character'], q['clue'], 0 if q['type'] == 'chatter' else 1])
        added += 1
    db_quotes.sort(key=lambda q: (q[1], q[0]))
    with open(json_path, 'w', encoding='utf-8') as f:
        json.dump(db_quotes, f, ensure_ascii=False, separators=(',', ':'))
    print(f"Updated {json_path} with {added} quotes for {hero_name}.")

# ==========================================
# MAIN EXECUTION ENTRY
# ==========================================
if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Unified Marvel Rivals Hero Data Scraper & Extractor")
    parser.add_argument('--hero', type=str, required=True, help="Hero Name (e.g. 'Jubilee')")
    parser.add_argument('--mode', type=str, choices=['both', 'abilities', 'quotes'], default='both',
                        help="Extraction mode: 'abilities' only, 'quotes' only, or 'both'")
    
    args = parser.parse_args()
    
    # Normalize hero name case from the global list if present
    normalized_name = args.hero
    for h in HEROES_LIST:
        if args.hero.lower() == h.lower():
            normalized_name = h
            break
            
    # Resolve project root dir
    scripts_dir = os.path.dirname(os.path.abspath(__file__))
    root_dir = os.path.abspath(os.path.join(scripts_dir, '..'))
    
    print(f"Project root directory: {root_dir}")
    print(f"Selected Hero Name: {normalized_name}")
    print(f"Selected Mode: {args.mode}")
    
    start_time = time.time()
    
    if args.mode in ['both', 'abilities']:
        extract_abilities(normalized_name, root_dir)
        
    if args.mode in ['both', 'quotes']:
        extract_quotes(normalized_name, root_dir)
        
    print(f"\nExecution finished in {time.time() - start_time:.2f} seconds.")
