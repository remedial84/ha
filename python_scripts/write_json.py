import json
import sys

def write_json():
    # Usage: python3 write_json.py <filename> <json_string>
    if len(sys.argv) < 3:
        return

    filename = f"/config/{sys.argv[1]}"
    payload = sys.argv[2]

    try:
        # We parse it to ensure it's valid JSON, then write it
        data = json.loads(payload)
        with open(filename, 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
    except Exception as e:
        # This will show up in your HA logs
        print(f"Error writing to {filename}: {e}")

if __name__ == "__main__":
    write_json()