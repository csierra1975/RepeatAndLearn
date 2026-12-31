"""Failures and timings of the voice services, sent to Sentry. Without SENTRY_DSN none of this does anything.

Only the type of the failure, where it happened, the language, sizes and times leave. Never a phrase, a
recording nor what was heard.
"""

import contextlib
import os
import re
import time

DSN = os.environ.get("SENTRY_DSN")
if DSN:
    import sentry_sdk

QUOTED = re.compile(r"""(["'«]).*?(["'»])""", re.DOTALL)


def clean(event, _hint):
    for key in ("user", "extra", "request", "breadcrumbs", "server_name", "modules"):
        event.pop(key, None)
    for value in (event.get("exception") or {}).get("values", []):
        # What an error quotes can be the phrase it was working on.
        value["value"] = QUOTED.sub(r"\1…\2", str(value.get("value", "")))[:300]
    return event


def start(mode):
    if not DSN:
        return
    sentry_sdk.init(
        DSN,
        environment=os.environ.get("SENTRY_ENVIRONMENT") or "production",
        traces_sample_rate=float(os.environ.get("SENTRY_TRACES_SAMPLE_RATE") or "1"),
        # Nothing gathered by itself: only what this file sends.
        default_integrations=False,
        auto_enabling_integrations=False,
        data_collection={"user_info": False, "http_bodies": [], "stack_frame_variables": False},
        before_send=clean,
        # Not the name of the machine.
        server_name="voice",
    )
    sentry_sdk.set_tag("service", mode)


def failure(error):
    if DSN:
        sentry_sdk.capture_exception(error)


@contextlib.contextmanager
def request(headers, name):
    """Times one request, as part of the trace the application started."""
    if not DSN:
        yield lambda **_: None
        return
    with sentry_sdk.isolation_scope():
        sentry_sdk.continue_trace({key: headers.get(key) for key in ("sentry-trace", "baggage") if headers.get(key)})
        with sentry_sdk.traces.start_span(name=name, parent_span=None) as span:

            def note(**data):
                for key, value in data.items():
                    span.set_attribute(f"app.{key}", value)

            try:
                yield note
            except Exception as error:
                sentry_sdk.capture_exception(error)
                raise


@contextlib.contextmanager
def queued(lock, note):
    """Takes the turn of the models, noting apart the time waiting for it and the time working."""
    asked = time.monotonic()
    with lock:
        started = time.monotonic()
        note(wait_seconds=round(started - asked, 3))
        try:
            yield
        finally:
            note(work_seconds=round(time.monotonic() - started, 3))
