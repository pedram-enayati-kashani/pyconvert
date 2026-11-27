from django.views.generic import DetailView
from Admin_panel.helpers.client.Page import getPage
from Admin_panel.helpers.client.schema import page_schema

class ImageConvert(DetailView):
    template_name = "pages/tools/convert-image.html"
    context_object_name = "page"

    def get_object(self):
        return getPage('convert-image')

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        context["schema"] = page_schema(self.request, self.object)
        return context