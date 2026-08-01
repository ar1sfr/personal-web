---
title: Rate-Limited Payment Gateway
description: A payment gateway that survives traffic spikes by shedding load predictably instead of failing in unpredictable ways.
stack: ['Go', 'PostgreSQL', 'Redis']
role: Backend engineer
repoUrl: https://github.com/arisfathur/example
featured: true
order: 1
---

<!-- TODO(owner): replace with a real project. Keep the three-part shape
     below — it is what makes a project page persuasive rather than a
     feature list. -->

## Problem

Traffic arrived in bursts far above the sustained average, and the gateway
failed in whichever way the bottleneck happened to surface first.

## Approach

A token-bucket limiter at the edge, with per-merchant buckets so one
merchant's burst could not consume another's capacity.

## Outcome

Load shedding became predictable and observable, which made capacity
planning a calculation rather than a guess.
