# -*- coding: utf-8 -*-
import json, sys, time, subprocess, urllib.parse
sys.stdout.reconfigure(encoding='utf-8')
TERMS = [
 "EA SPORTS FC 26", "EA SPORTS FC 25", "EA SPORTS FC 24", "FIFA 23",
 "eFootball", "Football Manager 2026", "Football Manager 2024",
 "NBA 2K26", "NBA 2K25", "NBA 2K24", "NBA 2K23",
 "WWE 2K25", "WWE 2K24", "F1 25", "F1 24", "EA SPORTS WRC",
 "Madden NFL 26", "Madden NFL 25", "EA SPORTS UFC 5", "TopSpin 2K25",
 "Rocket League", "Tony Hawk's Pro Skater 1 + 2", "Riders Republic",
]
out = []
for term in TERMS:
    url = 'https://store.steampowered.com/api/storesearch/?term=' + urllib.parse.quote(term) + '&cc=cn&l=schinese'
    try:
        r = subprocess.run(['curl', '-s', '-L', '-m', '18', '-A', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120', url], capture_output=True)
        data = json.loads(r.stdout.decode('utf-8', 'ignore') or '{}')
        items = [{'id': it.get('id'), 'name': it.get('name')} for it in (data.get('items') or [])[:5]]
    except Exception as e:
        items = []; print('ERR', term, e)
    out.append({'term': term, 'items': items})
    print(term, '->', [(it['id'], it['name']) for it in items[:3]])
    time.sleep(0.5)
json.dump(out, open('_tmp/sports/steam_search.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
