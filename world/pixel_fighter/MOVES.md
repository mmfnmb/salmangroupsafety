# حركات المقاتل (الشعر الأصفر) — 4 بالإيد + 3 بالرجل

**شكل الشيت:** كل حركة ورقة واحدة، نفس الشخصية (بيكسل، شعر أصفر، لبس أسود بحزام أحمر، أربطة بيضا)، من الجنب ناحية اليمين، خلفية بيضا، فريمات متباعدة بالتساوي، من غير كتابة.

**البداية لكل Prompt (انسخها قبل التفاصيل):**
> Same pixel art character as the reference (blond hair, black sleeveless outfit with red sash, white wrist bandages, white belt), side view facing right.

---
## 🥊 ضربات بالإيد (4)

### 1) سيل اللكمات — «المطر السريع» (8 فريمات)
يضرب لكمات سريعة متتالية بالإيدين، وصور باهتة للإيد (ظل) توضّح السرعة.
> Sprite sheet of 8 frames (4 on top, 4 on bottom): a rapid flurry of punches, alternating left and right fists, with faint blurred afterimages of the fists, body leaning forward, feet planted. Frame 1 guard, frames 2-7 alternating punches getting faster, frame 8 return to guard.

### 2) ضربة الصاعقة — «اللكمة الدوارة» (7 فريمات)
يلف جسمه كله ويضرب بظهر القبضة.
> Sprite sheet of 7 frames: a spinning backfist. 1) guard, 2) crouch and twist body away, 3) turning with back toward the viewer, 4) arm swinging around, 5) full extension of the backfist, 6) slow down, 7) return to stance.

### 3) قبضة النار — «اللكمة المشتعلة» (8 فريمات)
يشحن القبضة بنار برتقالية (بكسلات) ثم يضرب.
> Sprite sheet of 8 frames: a flaming fist. Frames 1-4 charge the right fist with orange pixel fire growing larger, frames 5-6 punch forward with a fire trail, frames 7-8 fire fades and return to stance.

### 4) ضربة الأرض — «الدق على الأرض» (7 فريمات)
ينزل على ركبة ويضرب الأرض، فتطلع موجة (غبار وحجارة صغيرة).
> Sprite sheet of 7 frames: a ground slam. 1) raise both fists overhead, 2) jump slightly, 3) crash down on one knee, 4) fist hitting the ground with a pixel shockwave and dust, 5) rocks flying up, 6) dust settling, 7) stand back up.

---
### ⭐ حركة اقترحها المستخدم: «قرص الطاقة الدوّار» (8 فريمات للجسم + حلقة منفصلة)
بيرفع إيده، وفوقها **حلقة طاقة بحواف مسنّنة** بتلف وتكبر، وبعدين **يرميها**.
- **الحلقة 2D حقيقية:** دايرة مسطّحة **بتواجه الشاشة** (مش بيضاوي، ومش بالطول من الجنب)، زي عجلة واقفة فوق الإيد.
- **الحلقة بترسمها الكود** (مش الأداة)، فتبقى مظبوطة: أسنان منشار، لونها أزرق وأبيض، بتلف 4 فريمات، وبتكبر 6 مراحل (ملفات `art/ring_spin_1x.png` و`art/ring_grow_1x.png`).
- **ورقة الجسم (من أداتك، من غير حلقة):**
> Same pixel art character as the reference (blond hair, black sleeveless outfit with red sash, white wrist bandages), side view facing right. Sprite sheet of 8 frames (4 on top, 4 on bottom), NO ring or energy drawn: 1) guard stance, 2) right arm raising, open palm facing up, 3) arm fully raised above the head, palm up (hold), 4) arm still raised (hold, slight lean back), 5) arm pulling back behind the head to throw, 6) arm swinging forward, 7) arm fully extended forward after the throw, open palm, 8) arm lowers, back to stance. Plain white background, evenly spaced, no text.
- **الحلقة:** أركّبها أنا فوق الإيد (تكبر في فريمات 2-4، وتطير في 6-8 بخط ضوء).

## 🦵 ضربات بالرجل (3)

### 5) ركلة الصاروخ — «الركلة الطايرة» (7 فريمات)
يقفز في الهوا ويركل بالرجلين للأمام.
> Sprite sheet of 7 frames: a flying double kick. 1) crouch, 2) launch up, 3) both knees tucked in the air, 4) both feet kicking forward at head height, 5) holding the kick with a speed streak, 6) landing, 7) return to stance.

### 6) ركلة الهلال — «الركلة النصف دايرية» (6 فريمات)
رجل بتعمل قوس كبير (زي الهلال) من تحت لفوق، وخط ضوء أبيض خلفها.
> Sprite sheet of 6 frames: a crescent kick. 1) stance, 2) lift the back leg, 3) leg sweeping in a wide arc upward with a white crescent-shaped pixel trail, 4) top of the arc above the head, 5) leg coming down, 6) return to stance.

### 7) ركلة الإعصار — «ركلة الدوران في الهوا» (8 فريمات)
يقفز ويلف في الهوا لفة كاملة وهو يركل.
> Sprite sheet of 8 frames: a tornado spin kick. 1) crouch, 2) jump, 3-6) spinning one full turn in the air with the leg extended and a small pixel whirlwind around, 7) landing, 8) return to stance.

---
## ترتيب الاستخدام في اللعبة (مقترح)
| الحركة | الزر | استهلاك الطاقة |
|---|---|---|
| سيل اللكمات | ضرب + ضرب + ضرب | صغير |
| اللكمة الدوارة | ← + ضرب | متوسط |
| قبضة النار | ↓ → + ضرب | كبير |
| ضربة الأرض | ↓ + ضرب قوية | كبير |
| ركلة الصاروخ | ↑ + ركلة | متوسط |
| ركلة الهلال | → + ركلة | صغير |
| ركلة الإعصار | ↓ ↑ + ركلة | كبير |

## ملاحظات
- كل الحركات كرتونية (فرقعة وغبار)، مفيش دم.
- لو الأداة ما حافظتش على نفس الشخصية، زوّد في الـPrompt: "keep the character identical in every frame".

---
## ⭐ السلسلة (Combo): «لكمات ثم ركلة الظل» — فكرة المستخدم
**التسلسل:** لكمات سريعة متتالية ← الخصم يطير فوق ← المقاتل يختفي ويظهر **وراء** الخصم في الهوا ← **ركلة** ← الخصم يقع على الأرض (تأثير غبار).

**نحتاج ورقتين:** ورقة المقاتل (أ) وورقة الخصم (ب)، وأنا أركّبهم في نفس المشهد وأحرّك المسارات (الطيران والسقوط) بالكود.

### ورقة (أ): المقاتل (12 فريم، 4 في كل صف)
```
Same pixel art character as the reference (blond hair, black sleeveless outfit with red sash, white wrist bandages), side view facing right. Sprite sheet of 12 frames (4 per row, 3 rows), NO opponent drawn:
1) guard stance,
2) right punch extended, 3) left punch extended, 4) right punch extended with faint afterimage fists,
5) left punch with afterimages, 6) final strong uppercut with fist rising and body lifting slightly,
7) character vanishing: semi-transparent ghost silhouette fading out in the air,
8) character appears in mid-air, back to the viewer's right side (facing left), knees bent, ghost trail behind,
9) in the air, leg pulled back preparing a kick, facing left,
10) mid-air kick extended, leg straight, facing left, motion lines,
11) landing in a crouch, facing left,
12) standing back up in guard stance, facing right.
Same pixel size and colors in every frame. Plain white background, frames evenly spaced, no text.
```
### ورقة (ب): الخصم (8 فريمات)
> الخصم: شخصية بيكسل بنفس الستايل، لكن **شعر أزرق ولبس أبيض** (قابلة للتغيير). ولو عايز خصم مختلف قولّي.
```
A pixel art opponent fighter in the same style and size as the reference (spiky blue hair, white sleeveless outfit with orange belt, black pants), side view facing left. Sprite sheet of 8 frames (4 per row, 2 rows):
1) guard stance, 2) hit by a punch, head snapping back, 3) hit again, body leaning back, 4) hit again with an impact star effect,
5) launched upward by an uppercut, body bent backward, in the air,
6) high in the air, arms limp, spinning slightly,
7) knocked downward after a kick, falling head first-ish diagonal, motion lines,
8) lying flat on the ground after impact with a small dust cloud, dizzy stars above the head.
Plain white background, frames evenly spaced, no text.
```
## توقيت مقترح (ث)
لكمات: 0.07 × 5 | أبركت 0.10 | اختفاء 0.08 | ظهور 0.08 | تجهيز الركلة 0.10 | الركلة 0.10 | سقوط 0.20 | غبار 0.30
