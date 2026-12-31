---
layout: post
title:  "Create a site map using CasperJS and Graphviz"
description: "How to crawl a website with a CasperJS script and draw its structure as a visual site map with Graphviz."
image: /assets/previews/create-a-site-map-using-casperjs-and-graphviz.jpg
date:   2016-01-07 22:30:00
categories: projects
tags:
    - Dev
    - JavaScript
    - Web
---

I recently challenged myself to start learning CasperJS, a scripting tool that uses the PhantomJS WebKit headless browser to navigate the web. For one of my first projects, I decided to build a site map generation script. Since I was already familiar with the Graphviz tools I decided to use the Graphviz sfdp command-line tool to generate visual site maps. This post is a short introduction to the tool, and how to use it.

![A robot connects floating web pages to a larger page with string](/assets/robot-site-map.png){: .center-image width="1400" height="985" }

> CasperJS is an open-source navigation scripting & testing utility written in Javascript for the PhantomJS WebKit headless browser and SlimerJS (Gecko). It eases the process of defining a full navigation scenario and provides useful high-level functions, methods & syntactic sugar. - [casperjs](https://github.com/casperjs/casperjs)

The site mapper tool is available on [GitHub](https://github.com/markusos/site-mapper).

<div class="callout">
    <strong>Update: Dec 30, 2026</strong>
    <p>
        The original CasperJS project has been archived, and it is no longer actively maintained. The <a href="https://github.com/markusos/site-mapper">site-mapper</a> project now uses <a href="https://pptr.dev/">Puppeteer</a> instead.
    </p>
    <p>
        The site map is now a tree with one line to each page, because a map with every link is hard to read for a larger site. The image at the end of this post is from the new version.
    </p>
    <p>
        The commands below are for the original CasperJS version. To create a map with the current version, run <code>npm install</code>, then <code>node sitemap.js https://www.ostberg.dev/ --exclude '^/(tags/.|page/)' &gt; map.dot</code>, and then <code>dot -Tsvg map.dot -o sitemap.svg</code>.
    </p>
</div>

## How to use:

Install CasperJS. For more instructions, see here: [github.com/casperjs/casperjs](https://github.com/casperjs/casperjs)

{% highlight bash %}
$ brew install casperjs --devel
{% endhighlight %}

Run the script to crawl your website, in this case this site, http://markusos.github.io/:

{% highlight bash %}
$ casperjs sitemap.js http://markusos.github.io/ > map.dot
{% endhighlight %}

This scrapes the provided site by following all publicly accessible internal links the crawler can find on the site. The script outputs the site structure in [DOT format](https://en.wikipedia.org/wiki/DOT_(graph_description_language)) to the terminal's standard output and can easily be piped to a file for further processing.

If you want to generate a visual site map graph from the DOT file output, you need to have Graphviz installed. Use Brew to install it, or if you don't have a Mac with Brew get it from here: [www.graphviz.org](https://graphviz.org/download/)

{% highlight bash %}
$ brew install graphviz --with-gts
{% endhighlight %}

Run Graphviz on the site map DOT file with this command:

{% highlight bash %}
$ sfdp -Tsvg map.dot -o sitemap.svg
{% endhighlight %}

This creates an SVG image of the site map. It could look something like this:

[![A site map of this blog as a tree, where the front page leads to the sections, such as Projects, Work and Travel, and each section leads to its posts]({{site.url}}/assets/sitemap.svg){: .center-image width="1022" height="1144" loading="lazy" }]({{site.url}}/assets/sitemap.svg)
