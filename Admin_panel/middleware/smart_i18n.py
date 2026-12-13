from django.utils import translation


class SmartUrlLanguageMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        language_from_path = translation.get_language_from_path(request.path_info)

        lang = language_from_path or 'fa'

        translation.activate(lang)
        request.LANGUAGE_CODE = lang

        response = self.get_response(request)
        return response