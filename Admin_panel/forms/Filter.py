from django import forms
from App_panel.models.SectionModel import Section
from django.utils.translation import gettext_lazy as _

class FilterForm(forms.Form):
    status = forms.ChoiceField(
        choices=[
            ('all', _('All')),
            ('draft', _('Draft')),
            ('pending', _('Pending')),
            ('published', _('Published')),
            ('rejected', _('Rejected')),
        ],
        label=_('Status'),
        initial='all',
        required=False,
        widget = forms.Select(attrs={'class': 'form-select'})
    )

    title = forms.CharField(
        label=_('Title'),
        required=False,
        widget=forms.TextInput(attrs={
            'class': 'form-control',
            'placeholder': _('Search in title...')
        }),
    )

    section = forms.ModelChoiceField(
        queryset=Section.objects.filter(status='active',type="post"),
        label=_("Section"),
        empty_label=_("Select a section..."),
        error_messages={
            'required': _("Section selection is required."),
        },
        widget=forms.Select(attrs={'class': 'form-control'})
    )