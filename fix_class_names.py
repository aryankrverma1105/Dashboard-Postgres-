import os
import re

def fix_files():
    src_dir = r"D:\Dashboard Sologix\frontend\src"
    for root, dirs, files in os.walk(src_dir):
        for file in files:
            if file.endswith(".tsx"):
                filepath = os.path.join(root, file)
                print(f"Fixing classes in: {filepath}")
                
                with open(filepath, 'r', encoding='utf-8') as f:
                    content = f.read()
                
                # Replace class=" with className="
                # We need to make sure we don't match things like class Name or other code symbols,
                # but  class=" or  class={' is standard for JSX elements.
                fixed_content = content.replace(' class="', ' className="')
                fixed_content = fixed_content.replace(" class='", " className='")
                
                with open(filepath, 'w', encoding='utf-8') as f:
                    f.write(fixed_content)

if __name__ == "__main__":
    fix_files()
