import psycopg2
from config import DB_CONFIG

def search_columns():
    conn = psycopg2.connect(
        host=DB_CONFIG["host"],
        database=DB_CONFIG["database"],
        user=DB_CONFIG["user"],
        password=DB_CONFIG["password"],
        port=DB_CONFIG["port"]
    )
    cur = conn.cursor()
    
    # Let's search all columns in all tables in public schema for names containing 'dist' or 'csq'
    cur.execute("""
        SELECT table_name, column_name, data_type 
        FROM information_schema.columns 
        WHERE table_schema = 'public'
        AND (column_name LIKE '%%dist%%' OR column_name LIKE '%%csq%%' OR column_name = 's_c' OR column_name = 's_h');
    """)
    rows = cur.fetchall()
    print("Found matching columns across tables:")
    for r in rows:
        print(f"Table: {r[0]} | Column: {r[1]} | Type: {r[2]}")
        
    conn.close()

if __name__ == "__main__":
    search_columns()
