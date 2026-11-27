from django import template
from django.core.cache import cache
from Admin_panel.helpers.client.watermark import get_watermark
from django.utils.safestring import mark_safe
from sorl.thumbnail import get_thumbnail
from django.utils.html import escape

register = template.Library()

@register.simple_tag
def wm_version():
    watermark = get_watermark()

    if watermark:
        return watermark.version

    return 1

@register.simple_tag
def render_post_image(post,width,height):
    image_path = post.image if post.image else "defaults/demo.png"
    is_active = getattr(post, 'watermark', 'inactive') == 'active'
    options = {
        "format": "WEBP",
        "quality": 95,
        "crop": "center",
    }
    if is_active:
        options["watermark"] = True
    im = get_thumbnail(image_path, f"{width}x{height}", **options)
    html = f'''<img src="{im.url}" alt="{getattr(post, 'title', 'تصویر')}" 
               title="{getattr(post, 'title', 'تصویر')}" decoding="async" 
               width="{width}" height="{height}">'''

    return mark_safe(html)

@register.simple_tag
def render_post_image_gallery(post,item,width,height):
    image_path = item.image if item.image else "defaults/demo.png"
    is_active = getattr(post, 'watermark', 'inactive') == 'active'
    options = {
        "format": "WEBP",
        "quality": 95,
        "crop": "center",
    }
    if is_active:
        options["watermark"] = True
    im = get_thumbnail(image_path, f"{width}x{height}", **options)
    html = f'''<img src="{im.url}" alt="{getattr(item, 'alt_text', 'تصویر')}" 
               title="{getattr(item, 'alt_text', 'تصویر')}" decoding="async" 
               width="{width}" height="{height}">'''

    return mark_safe(html)


@register.simple_tag
def render_image(image, water_mark, title, width, height, classData=""):
    if not image:
        image_path = "defaults/demo.png"
    elif hasattr(image, 'name'):
        image_path = image.name
    else:
        image_path = str(image)
        if image_path.startswith('/media/'):
            image_path = image_path[7:]
        elif image_path.startswith('media/'):
            image_path = image_path[6:]

    options = {
        "format": "WEBP",
        "quality": 95,
        "crop": "center",
    }
    if water_mark:
        options["watermark"] = True

    try:
        im = get_thumbnail(image_path, f"{width}x{height}", **options)
        image_url = im.url
    except Exception as e:
        print(f"❌ ERROR: {e}")
        image_url = image.url if hasattr(image, 'url') else image_path

    safe_title = escape(title) if title else 'تصویر'
    safe_class = escape(classData) if classData else ''

    html = f'''<img src="{image_url}" 
                   alt="{safe_title}" 
                   title="{safe_title}" 
                   decoding="async" 
                   loading="lazy"
                   class="{safe_class}"
                   width="{width}" height="{height}">'''

    return mark_safe(html)