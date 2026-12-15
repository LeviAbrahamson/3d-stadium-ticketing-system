# Fetches live seat availability for the Wanderers seat map and prints the compact
# payload the 3D page reads from its database (2 bits per seat, in seat-map order).
# Optional: pass saved map.json and status.json paths to build the payload offline.
import json, base64, urllib.request, datetime, sys
E = '69f9e707a77383b6aa93f6b9'; Q = '?childEventIds=6a7305d96e6fd06cede9bb65'
get = lambda u: json.load(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0', 'Accept': 'application/json'}), timeout=90))
A = sys.argv[1:3]
m = (json.load(open(A[0])) if A else get(f'https://seatmap.vivenu.com/api/public/event/{E}/map?shrink=true'))['seatMap']['layers'][0]
st = (json.load(open(A[1])) if A else get(f'https://seatmap.vivenu.com/api/public/event/{E}/status{Q}'))['status']
codes = [{'free': 0, 'booked': 1, 'reserved': 1, 'blocked': 2, 'closed': 2}.get(st.get(se.get('statusId'), 'free'), 2)
         for s in m['sections'] for g in s['groups'] for r in g['rows'] for se in r['seats']]
b = bytearray((len(codes) + 3) // 4)
for i, c in enumerate(codes): b[i // 4] |= c << (2 * (i % 4))
ga = [int(v) if str(v := st.get(f"{x.get('statusId')}.booked", '')).isdigit() else None for x in m['ga']]  # tickets booked per GA area
print(json.dumps({'n': len(codes), 's': base64.b64encode(bytes(b)).decode(), 'ga': ga,
                  'free': codes.count(0), 'at': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds').replace('+00:00', 'Z')}))
