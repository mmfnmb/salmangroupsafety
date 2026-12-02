import torch, time
from diffusers import StableDiffusionPipeline, StableDiffusionImg2ImgPipeline, LCMScheduler
from PIL import Image
torch.set_num_threads(4)
pipe=StableDiffusionPipeline.from_pretrained('/tmp/anyv5',torch_dtype=torch.float32,safety_checker=None,requires_safety_checker=False,variant='fp16')
pipe.scheduler=LCMScheduler.from_config(pipe.scheduler.config); pipe.load_lora_weights('/tmp/lcm'); pipe.fuse_lora()
i2i=StableDiffusionImg2ImgPipeline(**pipe.components)
NEG='photo, realistic, 3d render, blurry, lowres, text, watermark, signature, deformed, extra limbs, bad anatomy, ugly, gore, blood'
STY='anime screencap, masterpiece, best quality, cel shading, bold clean lineart, flat colors, hand drawn, vibrant, '
def t2i(name,p,seed=7,w=704,h=400,g=1.5):
    t=time.time(); im=pipe(p,negative_prompt=NEG,num_inference_steps=4,guidance_scale=g,width=w,height=h,generator=torch.Generator().manual_seed(seed)).images[0]; im.save(name); print(name,round(time.time()-t),flush=True); return im
t2i('n_street.png',STY+'wide shot of a busy city street in the afternoon, many small people walking on the sidewalk and crossing, shops, blue sky, detailed anime background',seed=5)
base=t2i('w1.png',STY+'side view of a young man walking on a city street, full body, mid-stride with left leg forward, black hair, dark school uniform, buildings behind',seed=21)
for nm,pr,sd in (('w2.png','side view of a young man walking on a city street, full body, mid-stride with right leg forward, black hair, dark school uniform, buildings behind',22),):
    t=time.time(); im=i2i(STY+pr,image=base,strength=0.45,negative_prompt=NEG,num_inference_steps=6,guidance_scale=1.5,generator=torch.Generator().manual_seed(sd)).images[0]; im.save(nm); print(nm,round(time.time()-t),flush=True)
t2i('mouth.png',STY+'extreme close-up of a young man\'s face lower half, mouth wide open in shock, shouting, sharp lines, dramatic lighting, sweat',seed=9)
t2i('victims.png',STY+'silhouettes of people on a street covering their faces and screaming, blinding white light behind them, heat haze, overexposed, dramatic, no detail',seed=13,g=2.0)
print('ALL DONE',flush=True)
