from django.shortcuts import render
from Admin_panel.helpers.client.Section import GetSecPosts, GetMostVisitedSection, GetSection


def TopSection(request):
    return render(request, "component/index/top-section.html", GetSection("top-section"))

def Tools(request):
    return render(request, "component/index/tools.html", GetSection("tools"))

def WhyPyConvert(request):
    return render(request, "component/index/why-pyconvert.html", GetSection("why-pyconvert"))

def format(request):
    return render(request, "component/index/formats.html", GetSection("formats"))


def mostVisited(request):
    return render(request, "component/index/most_visited.html", GetMostVisitedSection("most_visited"))
