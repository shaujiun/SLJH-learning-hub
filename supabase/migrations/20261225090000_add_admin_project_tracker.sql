create table public.admin_project_tracker_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid()
    references public.contact_book_profiles(id) on delete cascade,
  seed_key text,
  project text not null check (project in ('contact', 'learning', 'shared')),
  kind text not null check (kind in ('milestone', 'add', 'change', 'verify', 'reminder')),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  details text not null default '' check (char_length(details) <= 2000),
  item_date date,
  stage text check (stage in ('main', 'local', 'deployed', 'accepted', 'archived')),
  done boolean not null default false,
  evidence_url text,
  created_at timestamptz not null default now(),
  unique (owner_id, seed_key),
  check (
    (kind = 'milestone' and item_date is not null and stage is not null and not done)
    or (kind <> 'milestone' and stage is null)
  )
);

alter table public.admin_project_tracker_items enable row level security;
revoke all on public.admin_project_tracker_items from public, anon, authenticated;
grant select on public.admin_project_tracker_items to authenticated;
grant insert (seed_key, project, kind, title, details, item_date, stage, evidence_url)
  on public.admin_project_tracker_items to authenticated;
grant update (project, kind, title, details, item_date, stage, done)
  on public.admin_project_tracker_items to authenticated;

create policy "approved admins read their own tracker items"
on public.admin_project_tracker_items for select to authenticated
using (owner_id = (select auth.uid()) and (select public.contact_book_is_admin()));

create policy "approved admins create their own tracker items"
on public.admin_project_tracker_items for insert to authenticated
with check (owner_id = (select auth.uid()) and (select public.contact_book_is_admin()));

create policy "approved admins update their own tracker items"
on public.admin_project_tracker_items for update to authenticated
using (owner_id = (select auth.uid()) and (select public.contact_book_is_admin()))
with check (owner_id = (select auth.uid()) and (select public.contact_book_is_admin()));

-- Install starter records once per account. Refreshes never overwrite edits or check marks.
create function public.seed_my_admin_project_tracker()
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if public.contact_book_is_admin() is not true then
    raise exception 'Only approved active administrators can open this tracker.' using errcode = '42501';
  end if;

  insert into public.admin_project_tracker_items
    (seed_key, project, kind, title, details, item_date, stage, evidence_url)
  select seed.key, seed.project, seed.kind, seed.title, seed.details, seed.item_date::date, seed.stage,
    case when seed.commit_id is not null then
      'https://github.com/shaujiun/' ||
      case when seed.project = 'contact' then 'SLJH114-06OCB' else 'SLJH-learning-hub' end ||
      '/commit/' || seed.commit_id
    end
  from (values
    ('ocb-core', 'contact', 'milestone', '聯絡簿第一版發布紀錄', '包含共用登入、學生／教師權限、分組作業與繳交、公告、榮譽榜及班級行事曆。此日期為首次正式發布紀錄，不是各功能開工日。', '2026-07-21', 'deployed', 'dbc52fe'),
    ('ocb-calendar', 'contact', 'milestone', '班級行事曆與 Excel 匯入', '初版公開存檔已含八年級對象篩選、預覽及重複資料攔截。日期為最早可追溯的主分支快照。', '2026-07-21', 'main', '3f295c2'),
    ('ocb-grades', 'contact', 'milestone', '個人成績管理', '新增個人成績與歷次資料入口。', '2026-07-23', 'main', '74758ab'),
    ('ocb-quiz', 'contact', 'milestone', '每日測驗提醒與聯絡簿歷程', '記錄各科測驗次數與歷次聯絡事項。', '2026-07-27', 'main', 'b9ed1ba'),
    ('ocb-resources', 'contact', 'milestone', '學習方法與影片資源管理', '文章、影片、封面與科目篩選。', '2026-07-28', 'main', '0fb0aea'),
    ('ocb-groups', 'contact', 'milestone', '學習資源共同、數學及英語 A／B 分組', '有發布紀錄；隔離學生帳號驗收另列待辦。', '2026-08-02', 'main', 'ecd4a9e'),
    ('ocb-grade-trend', 'contact', 'milestone', '成績比較、長期趨勢與排名顯示控制', '可比較成績並控制學生端班排與校排顯示。', '2026-08-06', 'main', '282947e'),
    ('ocb-announcement-tabs', 'contact', 'milestone', '公告與榮譽榜分頁', '學生端分流檢視，另有月份操作。', '2026-09-17', 'main', 'd909757'),
    ('ocb-multi-image', 'contact', 'milestone', '公告、資源與榮譽榜多圖', '公告與資源多圖及同日的榮譽榜多圖更新。', '2026-09-21', 'main', 'b627681'),
    ('ocb-missing', 'contact', 'milestone', '缺交報表與兩欄列印', '依日期、座號等條件篩選後列印。', '2026-09-22', 'main', 'f67991b'),
    ('ocb-batch', 'contact', 'milestone', '作業繳交狀態批次儲存', '可一次寫入多位學生的繳交狀況。', '2026-09-29', 'main', 'c6a8e84'),
    ('ocb-admission', 'contact', 'milestone', '超額比序自我檢核', '管理端與學生端可整理各學期紀錄；實際採計仍以官方公告為準。', '2026-10-06', 'main', '515233c'),
    ('ocb-dates', 'contact', 'milestone', '學生不同聯絡簿日期的作業清單一致性', '修正不同日期切換時的作業呈現。', '2026-10-31', 'main', '5b0cc58'),
    ('ocb-term', 'contact', 'milestone', '目前學期切換與跨學期分組修正', '分組重疊限制已按學期區隔；主分支包含學期切換與分組修正。', '2026-11-30', 'main', '22a7aaa'),
    ('hub-core', 'learning', 'milestone', '各科學習入口與每日專注任務', '建立登入後的科目入口、任務與進度基礎。', '2026-07-31', 'main', '1d01089'),
    ('hub-periodic', 'learning', 'milestone', '元素週期表即時對戰', '自然科元素週期表測驗／對戰的可追溯里程碑。', '2026-08-06', 'main', '24d119c'),
    ('hub-history', 'learning', 'milestone', '歷史時光地圖與正式題庫', '正式題庫納入 149 題；解析審核及其他年級教材另列待辦。', '2026-08-09', 'main', '09f5e7b'),
    ('hub-schulte', 'learning', 'milestone', '靜態舒爾特專注力訓練', '靜態方格與專注力練習的首個可追溯里程碑。', '2026-08-10', 'main', '26c57c3'),
    ('hub-phrases', 'learning', 'milestone', '週五名言佳句背誦', '名言教材用於週五背誦任務，後續另有匯入與題目顯示修正。', '2026-08-17', 'main', '9157d11'),
    ('hub-maps', 'learning', 'milestone', '地理填圖系統', '建立地理填圖，後續已逐步擴充區域與模式。', '2026-08-22', 'main', '6e31d6f'),
    ('hub-detective', 'learning', 'milestone', '地理偵探', '第一階段關卡與操作入口。', '2026-09-05', 'main', 'c42ca17'),
    ('hub-formula', 'learning', 'milestone', '化學式前哨站', '化學式基礎學習活動。', '2026-09-06', 'main', 'ad10718'),
    ('hub-guest', 'learning', 'milestone', '訪客自由練習', '免註冊入口；訪客成績不寫入正式學生進度。', '2026-09-07', 'main', '6ee7af1'),
    ('hub-root', 'learning', 'milestone', '根式馬戲團桌遊', '雙人房桌面配置的里程碑，非遊戲首次建置日。', '2026-09-16', 'main', '2e7bafc'),
    ('hub-archived', 'learning', 'milestone', '量測實驗室封存', '僅管理者試測，不列入學生入口與每日任務。', '2026-09-18', 'archived', '43004ab'),
    ('hub-crosswords', 'learning', 'milestone', '填字圖', '建立填字圖遊戲入口，數字方格等變形挑戰後續擴充。', '2026-09-19', 'main', '7da3530'),
    ('hub-number-grid', 'learning', 'milestone', '十拿九穩之變形挑戰', '數字填格挑戰，附有題板與版面配置。', '2026-09-21', 'main', 'cb94fa9'),
    ('hub-reading', 'learning', 'milestone', '英語閱讀練習', '建立登入限定練習，心智圖、題目匯入與提示之後擴充。', '2026-09-23', 'main', 'ff63fd8'),
    ('hub-pythagoras', 'learning', 'milestone', '畢氏定理挑戰賽與每日任務', '挑戰賽接入學習任務。', '2026-10-12', 'main', 'ffcd0de'),
    ('hub-balance', 'learning', 'milestone', '化學反應平衡站', '新增化學反應式關卡與題庫。', '2026-10-16', 'main', '522279e'),
    ('hub-factor', 'learning', 'milestone', '因式交鋒單人與雙人對戰', '數學因式練習，後續另有雙人平衡與技能擴充。', '2026-10-27', 'main', 'c1765c8'),
    ('hub-science-map', 'learning', 'milestone', '自然科心智圖教材庫', '建立自然科心智圖教材入口。', '2026-11-02', 'main', '940f199'),
    ('hub-news', 'learning', 'milestone', '新聞縱橫填字', '新增新聞填字題型，後續擴充水果格與答案判定。', '2026-11-11', 'main', 'c8078a9'),
    ('hub-progress', 'learning', 'milestone', '統一學生學習進度', '主分支已整合進度；各活動與裝置的實測覆蓋以驗收文件為準。', '2026-11-21', 'main', 'e7f325f'),
    ('hub-reading-map', 'learning', 'milestone', '英語閱讀結構化心智圖', '主分支已見心智圖；真實文章及學生驗收待辦另列。', '2026-11-22', 'main', 'ce0fadc'),
    ('hub-task-recovery', 'learning', 'milestone', '每日任務補登來源修正', '已找回的待完成任務，進度需掛回該任務，不誤列為自由練習。', '2026-11-22', 'main', '9c4236d'),
    ('hub-idiom', 'learning', 'milestone', '成語填字圖難度導覽', '主分支已見難度導覽，不據此填寫學生驗收結果。', '2026-11-23', 'main', '2bfe09c'),
    ('hub-yizi', 'learning', 'milestone', '一字千金多人文字挑戰', '加入雙人文字遊戲，含四說新語與其他題型的擴充。', '2026-11-24', 'main', 'da6bb64'),
    ('hub-puzzle-sync', 'learning', 'milestone', '完成的填字答案跨裝置保留', '完成狀態與答案跨裝置保留修正。', '2026-11-30', 'main', '29c9e92'),
    ('hub-assessment', 'learning', 'milestone', '學力檢測資料層草稿', '本機資料清單：109～115 年七、八年級，42 個可下載資料包、1,340 題答案。尚未接學生介面或部署。', '2026-12-09', 'local', null),
    ('todo-ab', 'shared', 'verify', '隔離 A／B 組測試帳號驗收', '準備不影響正式學生的測試資料。核對共同、數學 A／B、英語 A／B 的資源及入口權限。', null, null, null),
    ('todo-ocb-roles', 'contact', 'verify', '聯絡簿角色及手機／平板操作', '用導師、已核准／未核准教師、作業長和學生測試帳號核對權限、作業與公告；也確認批次儲存失敗提示。', null, null, null),
    ('todo-ocb-resource', 'contact', 'add', '學習資源閱讀紀錄與個別指派', '待定：閱讀／觀看完成、收藏、期限與指定學生。先確定需求，再決定優先順序。', null, null, null),
    ('todo-ocb-score', 'contact', 'change', '釐清任課教師的成績權限', '先確認是否需要只讀或可維護本科成績，再安排資料庫權限與介面。', null, null, null),
    ('todo-ocb-admission', 'contact', 'reminder', '每學年核對超額比序採計規則', '招生規則公告後核對競賽採認、體適能門檻與多學期總分，不沿用未核對的規則。', null, null, null),
    ('todo-ocb-calendar', 'contact', 'add', '校務行事曆 PDF 匯入評估', '等有正式 PDF 樣本，再做擷取、預覽與人工確認。既有 Excel 匯入保留。', null, null, null),
    ('todo-shared-classes', 'shared', 'reminder', '其他老師加入後再評估多班級', '先維持八年六班使用；擴充前核對跨班權限、教師指派和班級初始化。', null, null, null),
    ('todo-hub-reading', 'learning', 'verify', '英語閱讀用真實文章及 A／B 組驗收', '確認儲存重載、匯入及提示定位，並逐組核對題量、判分和跨裝置進度。', null, null, null),
    ('todo-hub-progress', 'learning', 'verify', '補齊各活動與平板實機驗收', '每種每日任務各測一次完成、重玩、離開、重進與跨裝置接續；不把部分通過當成全面驗收。', null, null, null),
    ('todo-hub-history', 'learning', 'add', '歷史地圖其他年級與題目解析', '目前暫緩。七、九年級章節與解析先完成校閱，再評估是否加入每日任務。', null, null, null),
    ('todo-hub-assessment', 'learning', 'add', '學力檢測接入學生練習', '先確認題本利用方式、題組／英聽與答案例外，再做學生介面；109 年國語文七、八年級來源缺漏另追蹤。', null, null, null),
    ('todo-hub-assistance', 'learning', 'reminder', '學扶考古題等待老師另找來源', '與縣市學力檢測分開維護，不拿學力檢測替代。', null, null, null)
  ) as seed(key, project, kind, title, details, item_date, stage, commit_id)
  on conflict (owner_id, seed_key) do nothing;
end;
$$;

revoke all on function public.seed_my_admin_project_tracker() from public, anon, authenticated;
grant execute on function public.seed_my_admin_project_tracker() to authenticated;
