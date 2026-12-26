import torch, time
from diffusers import StableDiffusionPipeline, LCMScheduler
torch.set_num_threads(4)
pipe=StableDiffusionPipeline.from_pretrained('/tmp/anyv5',torch_dtype=torch.float32,safety_checker=None,requires_safety_checker=False,variant='fp16')
pipe.scheduler=LCMScheduler.from_config(pipe.scheduler.config); pipe.load_lora_weights('/tmp/lcm'); pipe.fuse_lora()
NEG='photo, realistic, 3d render, blurry, lowres, text, watermark, deformed, extra limbs, bad anatomy, ugly, front view, face visible, cropped, gore'
STY='anime screencap, masterpiece, best quality, cel shading, bold clean lineart, flat colors, '
P=['a high school boy in a dark uniform with black hair','a woman with long brown hair in a white blouse and red skirt','a man in a gray suit with short hair carrying a bag','a girl with a ponytail in a yellow hoodie and jeans']
for i,p in enumerate(P):
    t=time.time(); im=pipe(STY+'full body of '+p+' seen from behind, walking away, standing straight, legs visible, feet visible, simple plain white background, character sheet',negative_prompt=NEG,num_inference_steps=4,guidance_scale=1.8,width=448,height=704,generator=torch.Generator().manual_seed(40+i)).images[0]
    im.save(f'back{i}.png'); print('back',i,round(time.time()-t),flush=True)
print('ALL DONE',flush=True)
