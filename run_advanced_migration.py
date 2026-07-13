import psycopg2
from config import DB_CONFIG

def migrate_views_and_column():
    conn = psycopg2.connect(
        host=DB_CONFIG["host"],
        database=DB_CONFIG["database"],
        user=DB_CONFIG["user"],
        password=DB_CONFIG["password"],
        port=DB_CONFIG["port"]
    )
    cur = conn.cursor()

    try:
        # 1. Drop dependent views
        print("Dropping dependent views...")
        cur.execute("DROP VIEW IF EXISTS flood_dashboard_view CASCADE;")
        cur.execute("DROP VIEW IF EXISTS dashboard_view CASCADE;")
        cur.execute("DROP VIEW IF EXISTS flood_report CASCADE;")
        cur.execute("DROP VIEW IF EXISTS flood_dashboard CASCADE;")
        cur.execute("DROP VIEW IF EXISTS device_history CASCADE;")
        cur.execute("DROP VIEW IF EXISTS live_dashboard CASCADE;")
        cur.execute("DROP VIEW IF EXISTS live_sensor_data CASCADE;")
        cur.execute("DROP VIEW IF EXISTS latest_sensor_data CASCADE;")
        conn.commit()
        print("Views dropped successfully.")
    except Exception as e:
        print(f"Error dropping views: {e}")
        conn.rollback()
        conn.close()
        return

    try:
        # 2. Alter column distance to VARCHAR(2000)
        print("Altering sensor_data.distance column type to VARCHAR(2000)...")
        cur.execute("ALTER TABLE sensor_data ALTER COLUMN distance TYPE VARCHAR(2000) USING distance::varchar;")
        conn.commit()
        print("Column altered successfully.")
    except Exception as e:
        print(f"Error altering column: {e}")
        conn.rollback()
        # Even if it fails, try to recreate views
        recreate_views(cur, conn)
        conn.close()
        return

    # 3. Recreate views
    recreate_views(cur, conn)
    conn.close()

def recreate_views(cur, conn):
    print("Recreating views...")
    try:
        # Recreate latest_sensor_data
        cur.execute("""
            CREATE OR REPLACE VIEW latest_sensor_data AS
            SELECT DISTINCT ON (station_id) station_id AS id,
                distance,
                "timestamp"
            FROM sensor_data
            ORDER BY station_id, "timestamp" DESC;
        """)

        # Recreate live_sensor_data
        cur.execute("""
            CREATE OR REPLACE VIEW live_sensor_data AS
            SELECT DISTINCT ON (station_id) station_id AS id,
                distance,
                "timestamp"
            FROM sensor_data
            ORDER BY station_id, "timestamp" DESC;
        """)

        # Recreate live_dashboard
        cur.execute("""
            CREATE OR REPLACE VIEW live_dashboard AS
            SELECT d.id,
                d.distance,
                d."timestamp",
                h.sensor_health,
                h.battery,
                h.signal_strength,
                h.rssi,
                h.solar_voltage,
                h.solar_current,
                h.solar_power
            FROM (live_sensor_data d
                LEFT JOIN live_sensor_health h ON (((d.id)::text = (h.id)::text)));
        """)

        # Recreate device_history
        cur.execute("""
            CREATE OR REPLACE VIEW device_history AS
            SELECT d.station_id AS id,
                d.distance,
                h.sensor_health,
                h.battery,
                h.rssi,
                d."timestamp"
            FROM (sensor_data d
                LEFT JOIN sensor_health h ON ((((d.station_id)::text = (h.station_id)::text) AND (d."timestamp" = h."timestamp"))));
        """)

        # Recreate flood_dashboard
        # Note: Since distance is now varchar, we cast it to numeric for mathematical operations in old views
        cur.execute("""
            CREATE OR REPLACE VIEW flood_dashboard AS
            SELECT m.station_id,
                m.ward_no,
                m.location,
                m.latitude,
                m.longitude,
                m.radar_sensor_sno,
                m.pit_depth,
                d.distance,
                (m.pit_depth - (NULLIF(d.distance, '')::numeric)) AS current_level,
                CASE
                    WHEN ((m.pit_depth - (NULLIF(d.distance, '')::numeric)) < (1)::numeric) THEN 'GREEN'::text
                    WHEN ((m.pit_depth - (NULLIF(d.distance, '')::numeric)) < (2)::numeric) THEN 'YELLOW'::text
                    ELSE 'RED'::text
                END AS current_level_colour,
                CASE
                    WHEN ((m.pit_depth - (NULLIF(d.distance, '')::numeric)) < (1)::numeric) THEN 'SAFE'::text
                    WHEN ((m.pit_depth - (NULLIF(d.distance, '')::numeric)) < (2)::numeric) THEN 'WARNING'::text
                    ELSE 'DANGER'::text
                END AS category,
                d."timestamp",
                h.battery,
                h.signal_strength,
                h.rssi,
                h.sensor_health,
                CASE
                    WHEN (d."timestamp" > (now() - '00:05:00'::interval)) THEN 'ONLINE'::text
                    ELSE 'OFFLINE'::text
                END AS communication_status,
                m.je_name,
                m.contact_no,
                m.je_email,
                m.commissioner_contact
            FROM ((sensor_master m
                LEFT JOIN sensor_data d ON (((m.station_id)::text = (d.station_id)::text)))
                LEFT JOIN sensor_health h ON (((m.station_id)::text = (h.station_id)::text)));
        """)

        # Recreate flood_report
        # Cast distance to numeric if needed, or handle calculations safely
        cur.execute("""
            CREATE OR REPLACE VIEW flood_report AS
            SELECT sm.station_id,
                sm.ward_no,
                sm.location,
                concat(sm.latitude, ', ', sm.longitude) AS latitude_longitude,
                sm.radar_sensor_sno,
                sm.pit_depth,
                (sm.pit_depth - (NULLIF(sd.distance, '')::numeric)) AS current_level,
                CASE 
                    WHEN sm.pit_depth > 0 THEN ((sm.pit_depth - (NULLIF(sd.distance, '')::numeric)) / sm.pit_depth * 100)::integer
                    ELSE 0
                END AS current_level_percent,
                CASE
                    WHEN sm.pit_depth > 0 AND ((sm.pit_depth - (NULLIF(sd.distance, '')::numeric)) / sm.pit_depth * 100) >= 90 THEN 'Red'::text
                    WHEN sm.pit_depth > 0 AND ((sm.pit_depth - (NULLIF(sd.distance, '')::numeric)) / sm.pit_depth * 100) >= 70 THEN 'Orange'::text
                    WHEN sm.pit_depth > 0 AND ((sm.pit_depth - (NULLIF(sd.distance, '')::numeric)) / sm.pit_depth * 100) >= 40 THEN 'Yellow'::text
                    ELSE 'Green'::text
                END AS categorization,
                sd."timestamp",
                sh.battery,
                CASE
                    WHEN (sh.signal_strength > 20) THEN 'Connected'::text
                    ELSE 'Weak'::text
                END AS communication_status,
                sh.sensor_health,
                sm.je_name,
                sm.contact_no,
                sm.je_email,
                sm.commissioner_contact
            FROM ((sensor_master sm
                LEFT JOIN sensor_data sd ON (((sm.station_id)::text = (sd.station_id)::text)))
                LEFT JOIN sensor_health sh ON (((sm.station_id)::text = (sh.station_id)::text)));
        """)

        # Recreate dashboard_view
        cur.execute("""
            CREATE OR REPLACE VIEW dashboard_view AS
            SELECT sm.station_id,
                sm.ward_no,
                sm.location,
                sm.latitude,
                sm.longitude,
                sd.distance,
                (sm.pit_depth - (NULLIF(sd.distance, '')::numeric)) AS current_level,
                CASE
                    WHEN sm.pit_depth > 0 THEN ((sm.pit_depth - (NULLIF(sd.distance, '')::numeric)) / sm.pit_depth * 100)::integer
                    ELSE 0
                END AS current_level_percent,
                sd."timestamp" AS data_timestamp,
                sh.sensor_health,
                sh.battery,
                sh.signal_strength,
                sh.rssi,
                sh.solar_voltage,
                sh.solar_current,
                sh.solar_power,
                sh."timestamp" AS health_timestamp
            FROM ((sensor_master sm
                LEFT JOIN sensor_data sd ON (((sm.station_id)::text = (sd.station_id)::text)))
                LEFT JOIN sensor_health sh ON (((sm.station_id)::text = (sh.station_id)::text)));
        """)

        # Recreate flood_dashboard_view
        cur.execute("""
            CREATE OR REPLACE VIEW flood_dashboard_view AS
            SELECT sm.station_id,
                sm.ward_no,
                sm.location,
                sm.latitude,
                sm.longitude,
                sm.radar_sensor_sno,
                sm.pit_depth,
                sm.je_name,
                sm.contact_no,
                sm.je_email,
                sm.commissioner_contact,
                sd.distance,
                (sm.pit_depth - (NULLIF(sd.distance, '')::numeric)) AS current_level,
                CASE 
                    WHEN sm.pit_depth > 0 THEN ((sm.pit_depth - (NULLIF(sd.distance, '')::numeric)) / sm.pit_depth * 100)::integer
                    ELSE 0
                END AS current_level_percent,
                sd."timestamp",
                sh.sensor_health,
                sh.battery,
                sh.signal_strength,
                sh.rssi,
                sh.solar_voltage,
                sh.solar_current,
                sh.solar_power
            FROM ((sensor_master sm
                LEFT JOIN LATERAL ( SELECT sensor_data.station_id AS id,
                        sensor_data.distance,
                        sensor_data."timestamp",
                        sensor_data.record_id,
                        (sm.pit_depth - (NULLIF(sensor_data.distance, '')::numeric)) AS current_level,
                        CASE 
                            WHEN sm.pit_depth > 0 THEN ((sm.pit_depth - (NULLIF(sensor_data.distance, '')::numeric)) / sm.pit_depth * 100)::integer
                            ELSE 0
                        END AS current_level_percent
                    FROM sensor_data
                    WHERE ((sensor_data.station_id)::text = (sm.station_id)::text)
                    ORDER BY sensor_data."timestamp" DESC
                    LIMIT 1) sd ON (true))
                LEFT JOIN LATERAL ( SELECT sensor_health.station_id AS id,
                        sensor_health.sensor_health,
                        sensor_health.battery,
                        sensor_health.signal_strength,
                        sensor_health.rssi,
                        sensor_health.solar_voltage,
                        sensor_health.solar_current,
                        sensor_health.solar_power,
                        sensor_health."timestamp",
                        sensor_health.record_id
                    FROM sensor_health
                    WHERE ((sensor_health.station_id)::text = (sm.station_id)::text)
                    ORDER BY sensor_health."timestamp" DESC
                    LIMIT 1) sh ON (true));
        """)
        
        conn.commit()
        print("All views recreated successfully.")
    except Exception as e:
        print(f"Error recreating views: {e}")
        conn.rollback()

if __name__ == "__main__":
    migrate_views_and_column()
