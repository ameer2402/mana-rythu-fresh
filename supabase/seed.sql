-- Mana Rythu Fresh (Karimnagar) — Initial Catalog & Settings Seed
-- Run this in Supabase SQL Editor right after running supabase/schema.sql

insert into public.categories (id, name_en, name_te, emoji, sort_order, is_active) values
  ('daily', 'Daily Veggies', 'రోజువారీ కూరగాయలు', '🍅', 1, true),
  ('leafy', 'Leafy Greens', 'ఆకుకూరలు', '🥬', 2, true),
  ('roots', 'Roots & Tubers', 'దుంపలు', '🥔', 3, true),
  ('gourds', 'Gourds & Beans', 'కాయలు & చిక్కుళ్ళు', '🥒', 4, true),
  ('herbs', 'Herbs & Masala', 'మసాలా & సుగంధ', '🌶️', 5, true),
  ('fruits', 'Fresh Fruits', 'తాజా పండ్లు', '🍌', 6, true),
  ('combos', 'Combo Kits', 'కాంబో ప్యాక్స్', '🧺', 7, true)
on conflict (id) do update set
  name_en = excluded.name_en,
  name_te = excluded.name_te,
  emoji = excluded.emoji,
  sort_order = excluded.sort_order;

insert into public.products (id, category_id, name_en, name_te, emoji, bg_tint, tag, is_available, is_featured) values
  ('tomato', 'daily', 'Local Tomato (Desi)', 'నాటు టమాట', '🍅', '#fef2f2', 'Today Special', true, true),
  ('onion', 'roots', 'Red Onion', 'ఉల్లిపాయలు', '🧅', '#fdf2f8', 'Best Seller', true, true),
  ('potato', 'roots', 'Fresh Potato', 'బంగాళాదుంప', '🥔', '#fefce8', null, true, true),
  ('brinjal', 'daily', 'Purple Brinjal (Round)', 'వంకాయ', '🍆', '#f5f3ff', 'Farm Fresh', true, true),
  ('bhindi', 'daily', 'Tender Ladyfinger', 'బెండకాయ', '🫛', '#f0fdf4', null, true, true),
  ('carrot', 'roots', 'Ooty Carrot', 'క్యారెట్', '🥕', '#fff7ed', null, true, false),
  ('coriander', 'leafy', 'Fresh Coriander', 'కొత్తిమీర', '🌿', '#ecfdf5', 'Morning Pick', true, true),
  ('palak', 'leafy', 'Spinach (Palak)', 'పాలకూర', '🥬', '#f0fdf4', null, true, false),
  ('gongura', 'leafy', 'Telangana Gongura', 'గోంగూర', '🍃', '#ecfdf5', 'Local Fav', true, true),
  ('methi', 'leafy', 'Fenugreek Leaves (Methi)', 'మెంతికూర', '🌱', '#f0fdf4', null, true, false),
  ('mint', 'leafy', 'Mint Leaves (Pudina)', 'పుదీనా', '🌿', '#ecfdf5', null, true, false),
  ('greenchilli', 'herbs', 'Green Chilli (Spicy)', 'పచ్చిమిర్చి', '🌶️', '#fef2f2', null, true, false),
  ('ginger', 'herbs', 'Fresh Ginger', 'అల్లం', '🫚', '#fefce8', null, true, false),
  ('garlic', 'herbs', 'Garlic (Local Pod)', 'వెల్లుల్లి', '🧄', '#fafaf9', null, true, false),
  ('lemon', 'herbs', 'Fresh Lemon', 'నిమ్మకాయ', '🍋', '#fefce8', null, true, false),
  ('cucumber', 'gourds', 'Cucumber (Dosakaya / Keera)', 'కీరా దోసకాయ', '🥒', '#f0fdf4', null, true, false),
  ('ridgegourd', 'gourds', 'Ridge Gourd (Beerakaya)', 'బీరకాయ', '🥒', '#ecfdf5', null, true, false),
  ('bottlegourd', 'gourds', 'Bottle Gourd (Sorakaya)', 'సొరకాయ', '🍈', '#f0fdf4', null, true, false),
  ('cabbage', 'daily', 'Fresh Cabbage', 'క్యాబేజీ', '🥬', '#f0fdf4', null, true, false),
  ('cauliflower', 'daily', 'Cauliflower', 'కాలిఫ్లవర్', '🥦', '#fafaf9', null, true, false),
  ('beans', 'gourds', 'French Beans', 'బీన్స్', '🫘', '#ecfdf5', null, true, false),
  ('capsicum', 'daily', 'Green Capsicum', 'క్యాప్సికమ్', '🫑', '#f0fdf4', null, true, false),
  ('banana', 'fruits', 'Yelakki Banana (Small)', 'అరటిపండ్లు', '🍌', '#fefce8', 'Sweet', true, false),
  ('apple', 'fruits', 'Shimla Apple', 'ఆపిల్', '🍎', '#fef2f2', null, true, false),
  ('sambar-kit', 'combos', 'Sambar Veggie Combo', 'సాంబార్ కాంబో ప్యాక్', '🧺', '#fff7ed', 'Save ₹25', true, true),
  ('family-box', 'combos', 'Weekly Family Veg Box', 'వారపు ఫ్యామిలీ బాక్స్', '📦', '#f0fdf4', 'Value Pack', true, true)
on conflict (id) do nothing;

insert into public.product_variants (id, product_id, unit_label, weight_grams, price_inr, mrp_inr, in_stock) values
  ('tomato-500', 'tomato', '500g', 500, 18, 24, true),
  ('tomato-1000', 'tomato', '1 kg', 1000, 34, 44, true),
  ('tomato-2000', 'tomato', '2 kg', 2000, 64, 84, true),
  ('onion-500', 'onion', '500g', 500, 19, 25, true),
  ('onion-1000', 'onion', '1 kg', 1000, 36, 45, true),
  ('onion-2000', 'onion', '2 kg', 2000, 68, 88, true),
  ('potato-500', 'potato', '500g', 500, 18, 22, true),
  ('potato-1000', 'potato', '1 kg', 1000, 34, 42, true),
  ('potato-2000', 'potato', '2 kg', 2000, 65, 80, true),
  ('brinjal-250', 'brinjal', '250g', 250, 14, 18, true),
  ('brinjal-500', 'brinjal', '500g', 500, 26, 34, true),
  ('brinjal-1000', 'brinjal', '1 kg', 1000, 48, 62, true),
  ('bhindi-250', 'bhindi', '250g', 250, 15, 20, true),
  ('bhindi-500', 'bhindi', '500g', 500, 28, 36, true),
  ('bhindi-1000', 'bhindi', '1 kg', 1000, 52, 68, true),
  ('carrot-250', 'carrot', '250g', 250, 16, 22, true),
  ('carrot-500', 'carrot', '500g', 500, 30, 40, true),
  ('carrot-1000', 'carrot', '1 kg', 1000, 56, 72, true),
  ('coriander-1', 'coriander', '1 Bunch', 100, 10, 15, true),
  ('coriander-2', 'coriander', '2 Bunches', 200, 18, 28, true),
  ('palak-1', 'palak', '1 Bunch', 150, 15, 20, true),
  ('palak-2', 'palak', '2 Bunches', 300, 28, 38, true),
  ('gongura-1', 'gongura', '1 Bunch', 150, 15, 20, true),
  ('gongura-2', 'gongura', '2 Bunches', 300, 26, 38, true),
  ('methi-1', 'methi', '1 Bunch', 100, 12, 16, true),
  ('methi-2', 'methi', '2 Bunches', 200, 22, 30, true),
  ('mint-1', 'mint', '1 Bunch', 80, 10, 15, true),
  ('chilli-100', 'greenchilli', '100g', 100, 10, 14, true),
  ('chilli-250', 'greenchilli', '250g', 250, 22, 30, true),
  ('chilli-500', 'greenchilli', '500g', 500, 40, 55, true),
  ('ginger-100', 'ginger', '100g', 100, 16, 22, true),
  ('ginger-250', 'ginger', '250g', 250, 38, 50, true),
  ('garlic-100', 'garlic', '100g', 100, 24, 32, true),
  ('garlic-250', 'garlic', '250g', 250, 56, 75, true),
  ('lemon-4', 'lemon', '4 Pcs', 160, 20, 28, true),
  ('lemon-8', 'lemon', '8 Pcs', 320, 36, 50, true),
  ('cucumber-500', 'cucumber', '500g', 500, 22, 28, true),
  ('cucumber-1000', 'cucumber', '1 kg', 1000, 40, 52, true),
  ('ridgegourd-500', 'ridgegourd', '500g', 500, 28, 36, true),
  ('ridgegourd-1000', 'ridgegourd', '1 kg', 1000, 52, 66, true),
  ('bottlegourd-1', 'bottlegourd', '1 Piece (~700g)', 700, 32, 42, true),
  ('cabbage-1', 'cabbage', '1 Piece (~600g)', 600, 25, 32, true),
  ('cauliflower-1', 'cauliflower', '1 Piece', 600, 35, 45, true),
  ('beans-250', 'beans', '250g', 250, 22, 28, true),
  ('beans-500', 'beans', '500g', 500, 40, 52, true),
  ('capsicum-250', 'capsicum', '250g', 250, 20, 26, true),
  ('capsicum-500', 'capsicum', '500g', 500, 38, 50, true),
  ('banana-6', 'banana', '6 Pcs', 400, 30, 38, true),
  ('banana-12', 'banana', '12 Pcs (Dozen)', 800, 56, 72, true),
  ('apple-500', 'apple', '500g (~3-4 Pcs)', 500, 95, 120, true),
  ('apple-1000', 'apple', '1 kg', 1000, 185, 230, true),
  ('sambar-1', 'sambar-kit', '1 Kit (~1.5 kg)', 1500, 99, 124, true),
  ('family-1', 'family-box', '1 Box (~5 kg)', 5000, 269, 330, true)
on conflict (id) do nothing;

insert into public.coupons (id, code, title, type, value, min_order, is_active) values
  ('cpn-welcome', 'WELCOME', 'Free local delivery on orders ₹100+', 'free_delivery', 0, 100, true),
  ('cpn-combo20', 'COMBO20', 'Flat ₹20 off on orders ₹150+', 'flat', 20, 150, true),
  ('cpn-fresh50', 'FRESH50', 'Flat ₹50 off on orders ₹299+', 'flat', 50, 299, true)
on conflict (id) do update set
  title = excluded.title,
  type = excluded.type,
  value = excluded.value,
  min_order = excluded.min_order,
  is_active = excluded.is_active;

update public.products set
  description = 'Includes 250g Brinjal, 250g Drumstick/Bhindi, 250g Carrot, 250g Onion, 250g Tomato & 1 bunch Coriander + Curry leaves.',
  origin = 'Karimnagar Morning Pack'
where id = 'sambar-kit';

update public.products set
  description = 'Best for 3–4 member families: 1kg Tomato, 1kg Onion, 1kg Potato, 500g Brinjal, 500g Bhindi, 500g Carrot, 1 Palak, 1 Coriander, 250g Green Chilli & 4 Lemons.',
  origin = 'Handpicked Rythu Bazar'
where id = 'family-box';

insert into public.store_settings (
  id, store_name_en, store_name_te, tagline, is_store_open, cutoff_notice,
  min_order_amount, free_delivery_above, delivery_fee, upi_id, upi_payee_name,
  whatsapp_number, serviceable_areas, serviceable_pincodes, delivery_slots, delivery_agents
) values (
  1,
  'Mana Rythu Fresh',
  'మన రైతు ఫ్రెష్',
  'Farm-fresh daily vegetables from Karimnagar Rythu Bazar straight to your home.',
  true,
  'Order before 7:30 PM for tomorrow morning 6–9 AM fresh delivery',
  100,
  249,
  20,
  '9553005205@ptyes',
  'Mana Rythu Fresh',
  '918179747248',
  '["Mankammathota","Bhagathnagar","Kothirampur","Vavilalapally","Chintal","Kisan Nagar","Citizen Colony","Razvi Chaman","Sai Nagar","Adarsh Nagar","Mukarampura","Sapthagiri Colony","Ganesh Nagar","Srinagar Colony","Christian Colony","Vidyanagar","Jyothinagar","Ramnagar","Subhashnagar","Housing Board Colony","Collectorate Road","Kaman Road","Tower Circle","Alugunur","Bommakal","Rekurthi"]'::jsonb,
  '["505001","505002","505215","505481"]'::jsonb,
  '["Tomorrow Morning (6:00 – 9:00 AM)","Today Evening (5:00 – 8:00 PM)"]'::jsonb,
  '[{"id":"ag-imad","name":"Imad","phone":"7207507024"}]'::jsonb
) on conflict (id) do update set
  store_name_en = excluded.store_name_en,
  store_name_te = excluded.store_name_te,
  upi_id = excluded.upi_id,
  whatsapp_number = excluded.whatsapp_number,
  serviceable_areas = excluded.serviceable_areas,
  serviceable_pincodes = excluded.serviceable_pincodes;

