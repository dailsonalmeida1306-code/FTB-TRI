create extension if not exists pg_cron;
select cron.schedule('ftb-weekly-cleanup','0 * * * *',$job$select public.ftb_weekly_cleanup();$job$);
