---
title: Handling Retries in Go Without Melting Your Database
description: A practical look at exponential backoff, jitter, and why naive retry loops turn a brief outage into a sustained one.
pubDate: 2026-08-01
tags: ['go', 'reliability']
draft: false
---

<!-- TODO(owner): replace this entire file with your first real post. It is
     here as a worked example of valid frontmatter. Keep the field shape. -->

A retry loop without backoff is a load generator pointed at your own
database. When a dependency slows down, every caller retries at once, and
the retries arrive faster than the original traffic did.

## What goes wrong

Fixed-interval retries synchronise. Every client that failed at the same
moment retries at the same moment.

## Adding jitter

Randomising the delay spreads the retries out, which is the entire point.

## What to measure

Track retry count as a first-class metric. If it climbs while latency is
flat, something is retrying that should be failing fast.
