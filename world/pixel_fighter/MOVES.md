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
### ⭐ حركة اقترحها المستخدم: «قرص الطاقة الدوّار» (9 فريمات)
بيرفع إيده، وفوقها **حلقة طاقة بحواف مسنّنة** (زي منشار دايري) بتلف وتكبر، وبعدين **يرميها** على الخصم وتطير.
- **لونها:** أزرق وأبيض مضيء، بأسنان بيكسل (مش نسخة من حاجة معروفة).
- **التسلسل:** يرفع الإيد، الحلقة تظهر صغيرة وتلف، تكبر، يحرّك إيده كأنه يشدّها، يرميها بقوة، الحلقة تطير بخط ضوء، الإيد تنزل، رجوع للوقفة.
> Sprite sheet of 9 frames (5 on top, 4 on bottom): 1) guard stance, 2) raise the right hand open palm upward, 3) a small spinning serrated energy ring appears above the palm, 4) the ring grows larger with jagged saw-like teeth, white and light blue glow, 5) ring at full size spinning above the raised hand, 6) arm pulling back to throw, 7) arm throwing forward and releasing the ring, 8) the ring flying away leaving a pixel light trail, 9) arm lowers and returns to stance. Ring has an empty hollow center. Plain white background, evenly spaced, no text.
- **ملف الحلقة لوحدها:** ممكن تولّد حلقة تدور (4 فريمات لف) كملف منفصل، وأنا أركّبها فوق الإيد وأحركها بالكود.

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
