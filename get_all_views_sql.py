import psycopg2
from config import DB_CONFIG

def get_all_views():
    conn = psycopg2.connect(
        host=DB_CONFIG["host"],
        database=DB_CONFIG["database"],
        user=DB_CONFIG["user"],
        password=DB_CONFIG["password"],
        port=DB_CONFIG["port"]
    )
    cur = conn.cursor()
    
    cur.execute("""
        SELECT table_name, view_definition 
        FROM information_schema.views 
        WHERE table_schema = 'public';
    """)
    views = cur.fetchall()
    print("ALL views definitions:")
    for v in views:
        print("="*50)
        print(f"View Name: {v[0]}")
        print("="*50)
        print(v[1])
        
    conn.close()

if __name__ == "__main__":
    get_all_views()
