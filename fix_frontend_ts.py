import os
import re

def fix_all():
    # 1. Fix AuthContext NodeJS.Timeout
    auth_path = r"D:\Dashboard Sologix\frontend\src\context\AuthContext.tsx"
    with open(auth_path, 'r', encoding='utf-8') as f:
        auth_content = f.read()
    auth_content = auth_content.replace('NodeJS.Timeout', 'any')
    with open(auth_path, 'w', encoding='utf-8') as f:
        f.write(auth_content)
    print("Fixed AuthContext.tsx")

    # 2. Fix SensorMap Types and names
    map_path = r"D:\Dashboard Sologix\frontend\src\pages\SensorMap.tsx"
    with open(map_path, 'r', encoding='utf-8') as f:
        map_content = f.read()
    
    # Remove unused Info import
    map_content = map_content.replace("import { RefreshCw, MapPin, Info, AlertTriangle } from 'lucide-react';", "import { RefreshCw, MapPin, AlertTriangle } from 'lucide-react';")
    # Add declare const google at top
    if "declare const google" not in map_content:
        map_content = "declare const google: any;\n" + map_content
    # Replace references
    map_content = map_content.replace("import.meta.env", "(import.meta as any).env")
    map_content = map_content.replace("google.maps.Map", "any")
    map_content = map_content.replace("google.maps.Marker", "any")
    
    with open(map_path, 'w', encoding='utf-8') as f:
        f.write(map_content)
    print("Fixed SensorMap.tsx")

    # 3. Clean other unused imports
    # DashboardLayout SettingsIcon, HardDrive
    layout_path = r"D:\Dashboard Sologix\frontend\src\components\DashboardLayout.tsx"
    with open(layout_path, 'r', encoding='utf-8') as f:
        layout_content = f.read()
    layout_content = layout_content.replace("Settings as SettingsIcon,", "")
    layout_content = layout_content.replace("HardDrive", "")
    # Remove extra commas or cleanup
    layout_content = layout_content.replace("HardDrive,", "")
    with open(layout_path, 'w', encoding='utf-8') as f:
        f.write(layout_content)
    print("Fixed DashboardLayout.tsx imports")

    # AdminPanel HelpCircle
    admin_path = r"D:\Dashboard Sologix\frontend\src\pages\AdminPanel.tsx"
    with open(admin_path, 'r', encoding='utf-8') as f:
        admin_content = f.read()
    admin_content = admin_content.replace("ShieldCheck, HelpCircle", "ShieldCheck")
    with open(admin_path, 'w', encoding='utf-8') as f:
        f.write(admin_content)
    print("Fixed AdminPanel.tsx imports")

    # Analytics COLORS
    analytics_path = r"D:\Dashboard Sologix\frontend\src\pages\Analytics.tsx"
    with open(analytics_path, 'r', encoding='utf-8') as f:
        analytics_content = f.read()
    analytics_content = analytics_content.replace("const COLORS = ['#10B981', '#EF4444', '#6B7280']; // Green for OK, Red for FAULT, Gray for UNKNOWN", "")
    with open(analytics_path, 'w', encoding='utf-8') as f:
        f.write(analytics_content)
    print("Fixed Analytics.tsx imports")

    # LiveMonitoring Filter, AlertTriangle
    live_path = r"D:\Dashboard Sologix\frontend\src\pages\LiveMonitoring.tsx"
    with open(live_path, 'r', encoding='utf-8') as f:
        live_content = f.read()
    live_content = live_content.replace("Search, \n  Filter, \n  ArrowUpDown, \n  Download, \n  Printer, \n  RefreshCw, \n  AlertTriangle,", "Search, \n  ArrowUpDown, \n  Download, \n  Printer, \n  RefreshCw,")
    live_content = live_content.replace("Search, Filter, ArrowUpDown, Download, Printer, RefreshCw, AlertTriangle,", "Search, ArrowUpDown, Download, Printer, RefreshCw,")
    with open(live_path, 'w', encoding='utf-8') as f:
        f.write(live_content)
    print("Fixed LiveMonitoring.tsx imports")

    # Reports Calendar
    reports_path = r"D:\Dashboard Sologix\frontend\src\pages\Reports.tsx"
    with open(reports_path, 'r', encoding='utf-8') as f:
        reports_content = f.read()
    reports_content = reports_content.replace("FileText, Search, Download, Printer, RefreshCw, Calendar,", "FileText, Search, Download, Printer, RefreshCw,")
    with open(reports_path, 'w', encoding='utf-8') as f:
        f.write(reports_content)
    print("Fixed Reports.tsx imports")

    # 4. Global replacement of newline/whitespace "class=" or "class={"
    src_dir = r"D:\Dashboard Sologix\frontend\src"
    for root, dirs, files in os.walk(src_dir):
        for file in files:
            if file.endswith(".tsx"):
                filepath = os.path.join(root, file)
                with open(filepath, 'r', encoding='utf-8') as f:
                    content = f.read()
                
                # Regex replace: any whitespace followed by class= or class={
                # matches: \bclass=
                fixed = re.sub(r'\bclass=', 'className=', content)
                # also fix RefreshCw component parameters in App.tsx
                fixed = fixed.replace('class: className', 'className: className')
                fixed = fixed.replace('class: string', 'className: string')
                
                with open(filepath, 'w', encoding='utf-8') as f:
                    f.write(fixed)
                print(f"Applied class regex fixes to: {file}")

if __name__ == "__main__":
    fix_all()
