-- Preserve previously published activities and bind them to the registration
-- used by the previous verified-email flow at the time of submission.
with owners as (
  select a.id, p.id as participant_id
  from public.ftb_rank_activities a
  cross join lateral (
    select participant.id
    from public.ftb_participants participant
    where participant.email = a.athlete_key
      and participant.created_at <= a.created_at
    order by participant.created_at desc, participant.id
    limit 1
  ) p
  where a.athlete_key not like 'participant:%'
)
update public.ftb_rank_activities activity
set athlete_key = 'participant:' || owners.participant_id::text
from owners
where activity.id = owners.id;
