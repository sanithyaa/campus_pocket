-- Create a function that Supabase will trigger on an attendance insert
CREATE OR REPLACE FUNCTION handle_missed_first_class()
RETURNS TRIGGER AS $$
DECLARE
    session_record RECORD;
BEGIN
    -- Only proceed if the student is absent
    IF NEW.status = 'absent' THEN
        -- Get the session details
        SELECT * INTO session_record FROM class_sessions WHERE id = NEW.session_id;
        
        -- Check if it's the first period
        IF session_record.period_number = 1 THEN
            -- In a real scenario, we would trigger an Edge Function via HTTP POST using pg_net
            -- Example:
            /*
            PERFORM net.http_post(
                url := 'https://[PROJECT_REF].supabase.co/functions/v1/missed-class-alert',
                headers := '{"Content-Type": "application/json", "Authorization": "Bearer [ANON_KEY]"}'::jsonb,
                body := jsonb_build_object(
                    'student_id', NEW.student_id,
                    'session_id', NEW.session_id,
                    'session_date', session_record.session_date
                )
            );
            */
            RAISE NOTICE 'Triggered missed first class alert for student % on session %', NEW.student_id, NEW.session_id;
        END IF;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create the trigger on the attendance table
CREATE TRIGGER trigger_missed_first_class
AFTER INSERT ON attendance
FOR EACH ROW
EXECUTE FUNCTION handle_missed_first_class();
