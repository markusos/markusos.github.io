---
layout: default
title: Search
permalink: /search/
description: Search all posts on this site by word, title or tag, or start from a topic or one of the recent posts.
---

<header class="post-header">
  <h1 class="post-title">Search</h1>
</header>

<div id="search" data-baseurl="{{ site.baseurl }}" data-stop-words="{{ site.data.stop_words.words | join: " " | escape }}">
  <input type="search" id="search-input" placeholder="Search articles..." aria-label="Search articles" autofocus>

  <div id="search-suggestions">
    <h2>Topics</h2>
    <ul class="link-list">
      {% for group in site.data.navigation %}{% if group.title == "Topics" %}{% for link in group.links %}
      <li>{% include nav_link link=link %}</li>
      {% endfor %}{% endif %}{% endfor %}
    </ul>

    <h2>Recent posts</h2>
    <ul class="link-list">
      {% for post in site.posts limit: 5 %}
      <li><a href="{{ post.url | prepend: site.baseurl }}">{{ post.title }}</a></li>
      {% endfor %}
    </ul>
  </div>

  <div id="search-results">
    <p id="search-status" role="status"></p>
    <ul id="search-cards" class="post-cards"></ul>
  </div>
</div>

<script defer src="{{ site.baseurl }}/assets/js/post-cards.js?v={{ site.time | date: "%s" }}"></script>
<script defer src="{{ site.baseurl }}/assets/js/stemmer.js?v={{ site.time | date: "%s" }}"></script>
<script defer src="{{ site.baseurl }}/assets/js/search-index.js?v={{ site.time | date: "%s" }}"></script>
<script defer src="{{ site.baseurl }}/assets/js/search.js?v={{ site.time | date: "%s" }}"></script>
