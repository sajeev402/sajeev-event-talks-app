import urllib.request
import xml.etree.ElementTree as ET
import re
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

# Route for frontend
@app.route('/')
def index():
    return render_template('index.html')

# API Route to fetch and parse release notes
@app.route('/api/releases')
def get_releases():
    url = 'https://docs.cloud.google.com/feeds/bigquery-release-notes.xml'
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'})
        with urllib.request.urlopen(req, timeout=10) as response:
            xml_data = response.read()
        
        root = ET.fromstring(xml_data)
        ns = {'atom': 'http://www.w3.org/2005/Atom'}
        entries = []
        
        for entry_el in root.findall('atom:entry', ns):
            title_el = entry_el.find('atom:title', ns)
            date_str = title_el.text if title_el is not None else ""
            
            content_el = entry_el.find('atom:content', ns)
            content_html = content_el.text if content_el is not None else ""
            
            link_el = entry_el.find('atom:link[@rel="alternate"]', ns)
            link_url = link_el.attrib.get('href', '') if link_el is not None else ""
            
            # Extract update id
            id_el = entry_el.find('atom:id', ns)
            entry_id = id_el.text if id_el is not None else ""
            
            # Split content_html by <h3> tags
            # Format is usually: <h3>Type</h3> <p>Content</p>
            updates = []
            parts = re.split(r'<h3>(.*?)</h3>', content_html)
            
            if len(parts) > 1:
                # The first element is content before any <h3> (usually empty)
                for i in range(1, len(parts), 2):
                    update_type = parts[i].strip()
                    update_content = parts[i+1].strip() if i+1 < len(parts) else ""
                    updates.append({
                        'type': update_type,
                        'content': update_content
                    })
            else:
                updates.append({
                    'type': 'Update',
                    'content': content_html
                })
                
            entries.append({
                'date': date_str,
                'link': link_url,
                'id': entry_id,
                'updates': updates
            })
            
        return jsonify({
            'status': 'success',
            'data': entries
        })
    except Exception as e:
        return jsonify({
            'status': 'error',
            'message': str(e)
        }), 500

if __name__ == '__main__':
    app.run(debug=True, port=5000)
