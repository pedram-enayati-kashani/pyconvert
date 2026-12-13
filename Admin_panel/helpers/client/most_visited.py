import hashlib
import uuid
from django_redis import get_redis_connection
from Admin_panel.helpers.lang import getLang
from App_panel.models.PostModel import Post
from django.utils import timezone
from django.db.models import Case, When, Q
from datetime import timedelta
from django.conf import settings


def get_redis():
    return get_redis_connection("default")


def get_client_ip(request):
    cf_ip = request.META.get("HTTP_CF_CONNECTING_IP")
    if cf_ip:
        return cf_ip
    x_forwarded_for = request.META.get("HTTP_X_FORWARDED_FOR")
    if x_forwarded_for:
        return x_forwarded_for.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR")


def hash_ip(ip):
    value = f"{ip}:{settings.SECRET_KEY}"
    return hashlib.sha256(value.encode()).hexdigest()


# ✅ تابع جدید برای دریافت یا ساخت شناسه یکتا در کوکی
def get_unique_viewer_id(request):
    cookie_name = "agahima_viewer_id"
    viewer_id = request.COOKIES.get(cookie_name)

    if not viewer_id:
        viewer_id = str(uuid.uuid4())

    return viewer_id, cookie_name


def increase_post_views(request, post_id):
    redis_conn = get_redis()
    viewer_cookie_id, cookie_name = get_unique_viewer_id(request)
    lang = getLang()
    prefix = settings.REDIS_KEY_PREFIX

    # ۱. ساخت شناسه کاربر
    if request.user.is_authenticated:
        viewer_id = f"user:{request.user.id}"
    else:
        viewer_id = f"anon:{viewer_cookie_id}"

    # ==============================================
    # ✅ الف) جلوگیری از ثبت بازدید تکراری (رفرش)
    # ==============================================
    # کلید Cooldown ۲۴ ساعته (86400 ثانیه)
    cooldown_key = f"{prefix}:most_visited_post:{lang}:view_cooldown:{post_id}:{viewer_id}"

    is_new_view = redis_conn.set(cooldown_key, 1, ex=86400, nx=True)  # ✅ تغییر به ۲۴ ساعت

    if not is_new_view:
        return viewer_cookie_id, cookie_name

    # ==============================================
    # ب) مدیریت بازگشت‌ها (Returning Views)
    # ==============================================
    return_key = f"{prefix}:most_visited_post:{lang}:return:{post_id}:{viewer_id}"
    is_returning = redis_conn.exists(return_key)

    if is_returning:
        redis_conn.zincrby(f"{prefix}:most_visited_post:{lang}:views:returning_total", 1, post_id)
        unique_returning_key = f"{prefix}:most_visited_post:{lang}:views:returning_unique"
        redis_conn.sadd(unique_returning_key, f"{post_id}:{viewer_id}")

    # ثبت دیدن پست برای ۴۵ روز آینده (برای آمار بازگشت‌های بعدی)
    redis_conn.set(return_key, 1, ex=60 * 60 * 24 * 45)

    # ==============================================
    # ج) ثبت بازدید (فقط اگر بازدید جدید باشد)
    # ==============================================
    redis_conn.zincrby(f"{prefix}:most_visited_post:{lang}:views:total", 1, post_id)

    today = timezone.now().strftime("%Y-%m-%d")
    daily_key = f"{prefix}:most_visited_post:{lang}:views:daily:{today}"
    redis_conn.zincrby(daily_key, 1, post_id)
    redis_conn.expire(daily_key, 60 * 60 * 24 * 45)

    return viewer_cookie_id, cookie_name

def get_popular_by_days(days=1, limit=5):
    redis_conn = get_redis()
    today = timezone.now().date()
    keys = []

    for i in range(days):
        date = (today - timedelta(days=i)).strftime("%Y-%m-%d")
        keys.append(f"{settings.REDIS_KEY_PREFIX}:most_visited_post:{getLang()}:views:daily:{date}")

    if not keys:
        return []

    temp_key = f"{settings.REDIS_KEY_PREFIX}:most_visited_post:{getLang()}:views:temp:{days}:limit:{limit}"
    redis_conn.zunionstore(temp_key, keys)
    redis_conn.expire(temp_key, 10)

    post_items = redis_conn.zrevrange(temp_key, 0, limit - 1, withscores=True)

    if not post_items:
        return []

    post_ids = [int(post_id) for post_id, score in post_items]
    views_map = {int(post_id): int(score) for post_id, score in post_items}

    preserved = Case(*[When(pk=pk, then=pos) for pos, pk in enumerate(post_ids)])

    # ✅ اضافه کردن فیلتر تاریخ انتشار
    published_filter = Q(published_at__isnull=True) | Q(published_at__lte=timezone.now())

    posts = list(
        Post.objects.filter(published_filter)
        .filter(id__in=post_ids, status="published")
        .order_by(preserved)
    )

    # ✅ گرفتن تعداد بازگشت‌ها برای هر پست
    return_key = f"{settings.REDIS_KEY_PREFIX}:most_visited_post:{getLang()}:views:returning_total"
    returning_values = redis_conn.zmscore(return_key, post_ids)

    for post in posts:
        post.period_views = views_map.get(post.id, 0)
        post.returning_views = int(returning_values[post_ids.index(post.id)] or 0)

    return posts


def get_posts_total_views(post_ids):
    redis_conn = get_redis()
    key = f"{settings.REDIS_KEY_PREFIX}:most_visited_post:{getLang()}:views:total"
    if not post_ids:
        return {}
    values = redis_conn.zmscore(key, post_ids)
    return {int(post_id): int(score or 0) for post_id, score in zip(post_ids, values)}


def get_unique_returning_users_count(post_id):
    redis_conn = get_redis()
    lang = getLang()
    prefix = settings.REDIS_KEY_PREFIX
    unique_returning_key = f"{prefix}:most_visited_post:{lang}:views:returning_unique"
    all_members = redis_conn.smembers(unique_returning_key)
    count = 0
    for member in all_members:
        if member.decode('utf-8').startswith(f"{post_id}:"):
            count += 1

    return count