package com.receiptsfromthefuture;

import java.math.BigDecimal;
import java.util.List;

public record TradeOffRequest(BigDecimal purchasePrice, List<TradeOffItemRequest> comparisons) {}
