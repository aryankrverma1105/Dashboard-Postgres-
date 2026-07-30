import psycopg2
import pandas as pd
from config import DB_CONFIG


def get_connection():
    """
    Create PostgreSQL Connection
    """
    return psycopg2.connect(
        host=DB_CONFIG["host"],
        database=DB_CONFIG["database"],
        user=DB_CONFIG["user"],
        password=DB_CONFIG["password"],
        port=DB_CONFIG["port"]
    )


# ----------------------------------------------------
# Latest Sensor Data
# ----------------------------------------------------

def get_latest_sensor_data():

    conn = get_connection()

    query = """
    SELECT DISTINCT ON (station_id)
        station_id AS id,
        distance,
        timestamp
    FROM sensor_data
    ORDER BY station_id, timestamp DESC;
    """

    df = pd.read_sql(query, conn)

    conn.close()

    return df


# ----------------------------------------------------
# Latest Sensor Health
# ----------------------------------------------------

def get_latest_sensor_health():

    conn = get_connection()

    query = """
    SELECT DISTINCT ON (station_id)
        station_id AS id,
        sensor_health,
        battery,
        signal_strength,
        rssi,
        solar_voltage,
        solar_current,
        solar_power,
        timestamp
    FROM sensor_health
    ORDER BY station_id, timestamp DESC;
    """

    df = pd.read_sql(query, conn)

    conn.close()

    return df


# ----------------------------------------------------
# Total Devices
# ----------------------------------------------------

def total_devices():

    conn = get_connection()
    cur = conn.cursor()

    cur.execute("""
        SELECT COUNT(DISTINCT station_id)
        FROM sensor_data;
    """)

    value = cur.fetchone()[0]

    conn.close()

    return value


# ----------------------------------------------------
# Online Devices
# Device updated within last 10 minutes
# ----------------------------------------------------

def online_devices():

    conn = get_connection()
    cur = conn.cursor()

    cur.execute("""
        SELECT COUNT(*)
        FROM
        (
            SELECT DISTINCT ON (station_id)
                station_id,
                timestamp
            FROM sensor_data
            ORDER BY station_id,timestamp DESC
        ) t
        WHERE timestamp >= NOW() - INTERVAL '10 minutes';
    """)

    value = cur.fetchone()[0]

    conn.close()

    return value


# ----------------------------------------------------
# Faulty Devices
# ----------------------------------------------------

def faulty_devices():

    conn = get_connection()
    cur = conn.cursor()

    cur.execute("""
        SELECT COUNT(*)
        FROM
        (
            SELECT DISTINCT ON (station_id)
                station_id,
                sensor_health
            FROM sensor_health
            ORDER BY station_id,timestamp DESC
        ) t
        WHERE sensor_health='FAULT';
    """)

    value = cur.fetchone()[0]

    conn.close()

    return value


# ----------------------------------------------------
# History
# ----------------------------------------------------

def get_sensor_history(device):

    conn = get_connection()

    query = """
    SELECT *, station_id AS id
    FROM sensor_data
    WHERE station_id=%s
    ORDER BY timestamp DESC;
    """

    df = pd.read_sql(query, conn, params=(device,))

    conn.close()

    return df


# ----------------------------------------------------
# Health History
# ----------------------------------------------------

def get_health_history(device):

    conn = get_connection()

    query = """
    SELECT *, station_id AS id
    FROM sensor_health
    WHERE station_id=%s
    ORDER BY timestamp DESC;
    """

    df = pd.read_sql(query, conn, params=(device,))

    conn.close()

    return df


# ----------------------------------------------------
# Complete Sensor Data
# ----------------------------------------------------

def get_all_sensor_data():

    conn = get_connection()

    df = pd.read_sql(
        "SELECT *, station_id AS id FROM sensor_data ORDER BY timestamp DESC",
        conn
    )

    conn.close()

    return df


# ----------------------------------------------------
# Complete Sensor Health
# ----------------------------------------------------

def get_all_sensor_health():

    conn = get_connection()

    df = pd.read_sql(
        "SELECT *, station_id AS id FROM sensor_health ORDER BY timestamp DESC",
        conn
    )

    conn.close()

    return df