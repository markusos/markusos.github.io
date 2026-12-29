---
layout: about
title: About
permalink: /about/
description: Markus Östberg is a Principal Data Engineer at CipherHealth in New York City who builds data pipelines, Snowflake models and a platform for AI apps.
---

<header class="profile">
  <img src="{{ site.baseurl }}/assets/me.jpeg" alt="Portrait of Markus Östberg" width="638" height="640">
  <div>
    <h1>Markus Östberg</h1>
    <p class="profile-role">Principal Data Engineer</p>
    <p class="profile-links">
      <a href="https://www.linkedin.com/in/{{ site.linkedin_username }}">
        {% include icon.html name="linkedin" %}
        <span>LinkedIn</span>
      </a>
      <a href="https://github.com/{{ site.github_username }}">
        {% include icon.html name="github" %}
        <span>GitHub</span>
      </a>
    </p>
  </div>
</header>

## About Me

I have spent over a decade building software and data systems at [CipherHealth](https://cipherhealth.com/), from full-stack engineer to Principal Data Engineer. I design and build ELT pipelines, Snowflake data models and the analytics layer for healthcare data. More recently, I also build the platform that runs AI apps, workflows and agents on top of that data. I set the technical direction and stay hands-on with the design, the code and the reviews, although AI agents now do most of the typing.

I like problems that cross boundaries: from the application that creates the data, through the pipeline and the warehouse, to the person who needs an answer. Outside work I build [small projects](/projects/) and write about what I learn.

## Work

### CipherHealth

CipherHealth makes software that hospitals use to follow up with patients and to improve care during their stay. I have worked on most layers of it:

- **AI platform:** I lead the engineering effort for [CipherDelta](https://www.cipherhealth.com/products/ai-infrastructure), a platform where teams build and run apps, workflows and agents, with access control and approvals built in. It runs on TypeScript, Node and Google Cloud.
- **Data platform:** I lead the architecture of the pipelines and models behind our analytics and reporting. Airflow moves data from MongoDB to Snowflake, and dbt turns it into tested models.
- **Product engineering:** I started as a full-stack engineer on the main Ruby on Rails application. I was the lead developer of the Digital Rounding product, which was ranked first in its category in the [2019 Best in KLAS report](https://klasresearch.com/best-in-klas-ranking/digital-rounding/2019/340).

### Before CipherHealth

- **Engage, Washington, DC:** As a developer at this digital agency, now part of Forbes Tate Partners, I built custom sites and API integrations with Laravel, Django and WordPress. I also managed the hosting on AWS. Examples are a [move to a load-balanced AWS setup](/work/2015/03/29/migrating-a-live-site-to-amazon-aws.html) and [OverView](/work/2015/03/04/introducing-overview.html), a project view for Basecamp.
- **[Trustly](https://www.trustly.com/), Stockholm:** I built and maintained bank integrations, and parts of the Java framework behind them, for a payment system that processed millions of transactions across Europe.

## Tools

- **Data:** Snowflake, dbt, Airflow, MongoDB, PostgreSQL, SQL
- **Languages:** Python, TypeScript, JavaScript, Ruby
- **Infrastructure:** Google Cloud, Docker, Terraform

## Education

### KTH Royal Institute of Technology

Stockholm, Sweden

**Master of Science in Engineering**

Degree Programme in Computer Science and Engineering

- Master Thesis Project: [Subtopic extraction using graph-based methods](https://urn.kb.se/resolve?urn=urn:nbn:se:kth:diva-355112).
  - Explored subtopic extraction using search engine technology, combined with graph centrality ranking of topic candidates.

**Bachelor of Science**

Major in Computer Science

- Bachelor’s Project: [Genetic algorithms - How does its parameters affect evolution?](https://urn.kb.se/resolve?urn=urn:nbn:se:kth:diva-130859)
  - Explored how the algorithm parameters in Genetic Algorithm affect the evolution.
