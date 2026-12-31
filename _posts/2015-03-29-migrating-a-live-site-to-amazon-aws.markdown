---
layout: post
title:  "Migrating a live site to Amazon AWS"
description: "The main steps to move a live site from one DigitalOcean server to a load-balanced AWS setup with Elastic Beanstalk, RDS and S3."
image: /assets/previews/migrating-a-live-site-to-amazon-aws.jpg
date:   2015-03-29 17:00:00
categories: work
redirect_from: /engage/2015/03/29/migrating-a-live-site-to-amazon-aws.html
tags:
    - Dev
    - Web
    - Work
---

For the last week, I've spent a lot of time migrating one of Engage's clients from a single server setup hosted on DigitalOcean to a load-balanced multi-node server cluster setup on Amazon AWS. This post is a high-level walkthrough of the steps needed to migrate to Amazon AWS.

![A robot moves boxes on a hand truck from one small server to a group of three servers below a cloud](/assets/robot-aws-migration.png){: .center-image width="1400" height="602" }

The client site has a couple of thousand unique visitors a month. The main reason for the move was not that the single server could not handle the traffic, but that the client had strict demands on the site uptime. We minimize the risk of server maintenance or other unforeseeable events leading to site downtime by using a multi-node setup.

The figure below shows how the infrastructure is set up in the new AWS environment.

![Diagram of the website on AWS: it connects to an S3 bucket and to a load balancer with two app servers in Elastic Beanstalk, which share an RDS database with a worker server]({{site.url}}/assets/aws-setup.svg){: .center-image width="600" height="640" loading="lazy" }

The setup consists of an Elastic Beanstalk setup with two app server web nodes behind a load balancer. They use an AWS RDS Multi-AZ instance for database storage and an AWS S3 bucket for website assets like images and other documents. We also have a separate AWS EC2 instance as a worker server to handle Cron jobs and queuing tasks for the site.

Below are some of the steps needed to complete the migration, including some good resources:

- Setting up the new cluster on AWS
    - [Elastic Beanstalk](https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/GettingStarted.html)
    - [AWS RDS Database](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/CHAP_GettingStarted.CreatingConnecting.MySQL.html)
    - [AWS S3 Bucket for Assets](https://docs.aws.amazon.com/AmazonS3/latest/userguide/GetStartedWithS3.html#creating-bucket)
    - [AWS EC2 Worker Server](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/EC2_GetStarted.html#ec2-launch-instance)

    <br />
    Make sure the security groups are set up correctly so that the instances have access to each other and that you have SSH access to the servers.

- Migrating the Database

    This method assumes that the number of writes to the database is minimal while migrating. If possible set the site to maintenance mode.

    - Add query logging on the old production server.
    - Dump the database from the old production server.
    - Import the database to the new database server.
    - Update the database credentials of production to use the new AWS RDS as the production server.
    - Check the query log for INSERTS and UPDATES that need to be migrated to avoid data loss from the moment you dumped the database to the moment the site started using the RDS instance. Run these commands on the new server.

    <br />
    Depending on how much traffic your site has, this might not be the optimal solution. Try to do the database migration when the traffic to the site is at a minimum to minimize the number of transactions you have to recreate manually after the migration.

- Deploy the app to AWS
    - Set up the project so that you can deploy with the [EB CLI Tool](https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/eb-cli3.html).
    - Deploy using the `eb deploy` command.
    - Open the app site with the `eb open` command.
    <br /><br />

- Set up uploads to Amazon S3
    - Copy all current site assets to the S3 bucket
    - Update the app to link asset requests to the S3 bucket
    - Update the app to [send uploaded files to AWS S3](https://github.com/aws/aws-sdk-php)
    <br /><br />

- Set up the worker server (queue provider, cron jobs, etc.)

- Set up trusted proxies for your load balancer

    Make sure that your app [trusts the load balancer](https://fideloper.com/laravel-4-trusted-proxies). This makes it possible to access the client's IP address and other information that might be needed for logging purposes.

- Test everything! (More than you think might have stopped working.)
