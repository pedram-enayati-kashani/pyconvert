from App_panel.models import Post, Section
from django.core.cache import cache
from django.core.paginator import Paginator
from django.shortcuts import get_object_or_404
from Admin_panel.helpers.lang import getLang
from Admin_panel.helpers.client.most_visited import get_popular_by_days
from django.db.models import Prefetch, Q
from django.utils import timezone
from django.utils import timezone


def GetSecPosts(slug):
    """get posts of section"""

    cache_key = f"section_posts:{getLang()}:{slug}"
    data = cache.get(cache_key)
    if data:
        return data

    section = Section.objects.filter(slug=slug, status="active", type="post").first()
    if not section:
        return {}

    published_filter = Q(published_at__isnull=True) | Q(published_at__lte=timezone.now())

    posts = (
        Post.objects
        .filter(published_filter)  # ✅ اعمال فیلتر
        .filter(status="published", section=section)
        .select_related("user")
        .prefetch_related("tags", "categories")
        .order_by("-updated_at")[:section.display_number]
    )

    data = {
        "posts": list(posts),
        "section": section,
    }

    cache.set(cache_key, data, 600)
    return data


def get_section_posts_all(section_slug, page, per_page=15):
    version_key = f"section_posts_version:{getLang()}:{section_slug}"
    version = cache.get(version_key, 1)
    cache_key = f"section_posts:{getLang()}:{section_slug}:v{version}:page:{page}"

    data = cache.get(cache_key)
    if data:
        return data

    section = get_object_or_404(
        Section.objects.filter(
            slug=section_slug,
            status="active",
            type="post")
        .only('title', 'title_seo', 'image', 'description', 'description_seo', 'slug').order_by("id")
    )

    published_filter = Q(published_at__isnull=True) | Q(published_at__lte=timezone.now())

    posts = (
        Post.objects
        .filter(published_filter)
        .filter(section=section, status="published")
        .only('title', 'image', 'summery', 'created_at', 'slug', 'watermark',
              'published_at')
        .order_by("-updated_at")
    )

    paginator = Paginator(posts, per_page)
    page_obj = paginator.get_page(page)

    data = {
        "section": section,
        "paginator": paginator,
        "page_obj": page_obj,
        "posts": list(page_obj.object_list),
    }

    cache.set(cache_key, data, 600)

    return data


def GetSection(slug):
    cache_key = f"section:{getLang()}:{slug}"
    data = cache.get(cache_key)
    if data:
        return data
    section = Section.objects.filter(slug=slug, status="active", type="no_post").first()

    data = {
        "section": section,
    }

    cache.set(cache_key, data, 600)
    return data


def GetMostVisitedSection(slug, days=30):
    cache_key = f"section_mostVisited:{getLang()}:{slug}:days:{days}"
    data = cache.get(cache_key)
    if data is not None:
        return data

    section = Section.objects.filter(slug=slug, status="active").first()
    if not section:
        data = {
            "section": None,
            "posts": [],
        }
        cache.set(cache_key, data, 600)
        return data

    posts = get_popular_by_days(days=days, limit=section.display_number)

    data = {
        "section": section,
        "posts": posts,
    }
    cache.set(cache_key, data, 600)

    return data