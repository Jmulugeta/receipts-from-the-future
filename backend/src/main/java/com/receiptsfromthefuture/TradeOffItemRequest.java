package com.receiptsfromthefuture;

import java.math.BigDecimal;

public record TradeOffItemRequest(String id, String name, BigDecimal price) {}
