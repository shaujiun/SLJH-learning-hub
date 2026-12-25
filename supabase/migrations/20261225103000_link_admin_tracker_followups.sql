alter table public.admin_project_tracker_items
  add column milestone_id uuid,
  add column milestone_kind text generated always as ('milestone'::text) stored,
  add constraint admin_tracker_milestone_target_unique unique (owner_id, id, kind),
  add constraint admin_tracker_milestone_for_tasks check (milestone_id is null or kind <> 'milestone'),
  add constraint admin_tracker_same_owner_milestone_fk
    foreign key (owner_id, milestone_id, milestone_kind)
    references public.admin_project_tracker_items (owner_id, id, kind);

grant insert (milestone_id) on public.admin_project_tracker_items to authenticated;
grant update (milestone_id) on public.admin_project_tracker_items to authenticated;

create function public.seed_my_admin_project_tracker_v2()
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  -- The original initializer checks the role and leaves existing user edits intact.
  perform public.seed_my_admin_project_tracker();

  update public.admin_project_tracker_items as item
  set milestone_id = parent.id
  from (values
    ('todo-ab', 'ocb-groups'),
    ('todo-ocb-roles', 'ocb-core'),
    ('todo-ocb-resource', 'ocb-resources'),
    ('todo-ocb-score', 'ocb-grades'),
    ('todo-ocb-admission', 'ocb-admission'),
    ('todo-ocb-calendar', 'ocb-calendar'),
    ('todo-hub-reading', 'hub-reading-map'),
    ('todo-hub-progress', 'hub-progress'),
    ('todo-hub-history', 'hub-history'),
    ('todo-hub-assessment', 'hub-assessment')
  ) as link(item_key, milestone_key)
  join public.admin_project_tracker_items as parent
    on parent.seed_key = link.milestone_key and parent.kind = 'milestone'
  where item.owner_id = (select auth.uid()) and item.owner_id = parent.owner_id
    and item.seed_key = link.item_key and item.kind <> 'milestone' and item.milestone_id is null;

  insert into public.admin_project_tracker_items (seed_key, project, kind, title, details, milestone_id)
  select task.key, parent.project, task.kind, task.title, task.details, parent.id
  from (values
    ('followup-ocb-batch', 'ocb-batch', 'verify', '單獨驗收批次儲存失敗與重試', '用隔離測試資料模擬網路中斷，核對失敗提示與重試結果，確認不重複寫入或誤顯示成功。'),
    ('followup-ocb-term', 'ocb-term', 'verify', '複核換學期後的學生與教師畫面', '用隔離帳號檢查新學期分組／作業與前學期歷史顯示，確認跨學期設定互不影響。'),
    ('followup-ocb-announcements', 'ocb-announcement-tabs', 'verify', '手機驗收公告已讀與榮譽榜分頁', '用測試帳號確認月份切換、公告已讀回寫及多圖開啟，不以資料庫已部署代替操作驗收。'),
    ('followup-hub-periodic', 'hub-periodic', 'verify', '驗收元素週期表的自然科任務', '逐項檢查手機操作、個人升級、錯題重練及完成後回寫。'),
    ('followup-hub-schulte', 'hub-schulte', 'verify', '驗收舒爾特其他模式及紀錄回寫', '核對動態、圖形及詩句／名言模式的手機操作和個人紀錄；確認後再決定是否增加每日任務。'),
    ('followup-hub-history-task', 'hub-history', 'add', '評估歷史時光地圖是否開放每日任務', '先確認練習題與解析已校閱，再決定完成條件與是否保留週末未完成任務；未確認前維持現狀。'),
    ('followup-hub-recovery', 'hub-task-recovery', 'verify', '複測缺少任務編號時的補登', '以測試學生完成根式馬戲團、地理填圖及週期表任務，確認補登後歸到原任務而非自由練習。'),
    ('followup-hub-maps', 'hub-science-map', 'add', '盤點下一批自然科心智圖章節', '先確認冊別、缺漏章節與教材來源，再決定新增順序。'),
    ('followup-hub-assessment-gaps', 'hub-assessment', 'reminder', '追蹤 109 年國語文七、八年級題本來源', '原官方下載連結先前未能取得資料；補到可驗證的題本與答案再匯入，不用學扶題目代替。')
  ) as task(key, milestone_key, kind, title, details)
  join public.admin_project_tracker_items as parent
    on parent.seed_key = task.milestone_key and parent.kind = 'milestone'
    and parent.owner_id = (select auth.uid())
  on conflict (owner_id, seed_key) do nothing;
end;
$$;

revoke all on function public.seed_my_admin_project_tracker_v2() from public, anon, authenticated;
grant execute on function public.seed_my_admin_project_tracker_v2() to authenticated;
