package com.receiptsfromthefuture;

import java.math.BigDecimal;

public record TradeOffResult(String id, String name, BigDecimal price, BigDecimal count) {}
