from dataclasses import dataclass
from typing import Protocol


@dataclass(frozen=True)
class DeliveryReceipt:
    channel: str
    status: str
    provider_message_id: str


class SMSProviderProtocol(Protocol):
    async def send_sms(self, phone: str, message: str) -> DeliveryReceipt: ...


class PushProviderProtocol(Protocol):
    async def send_push(self, user_id: str, title: str, body: str) -> DeliveryReceipt: ...


class MockSMSProvider:
    async def send_sms(self, phone: str, message: str) -> DeliveryReceipt:
        return DeliveryReceipt(channel="sms", status="sent", provider_message_id="mock-sms-001")


class MockFCMProvider:
    async def send_push(self, user_id: str, title: str, body: str) -> DeliveryReceipt:
        return DeliveryReceipt(channel="push", status="sent", provider_message_id="mock-fcm-001")


def get_sms_provider() -> SMSProviderProtocol:
    return MockSMSProvider()


def get_push_provider() -> PushProviderProtocol:
    return MockFCMProvider()
