package com.receiptsfromthefuture;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.*;

class ReceiptCalculatorTest {
    private final ReceiptCalculator calculator = new ReceiptCalculator();
    private static BigDecimal d(String value) { return new BigDecimal(value); }

    @Test
    void defaultsPayAndCalculatesHoursToTwoDecimals() {
        var result = calculator.calculate(new ReceiptRequest("Textbook", d("25"), null, null, null, null, null));
        assertEquals(d("17.00"), result.hourlyPay());
        assertEquals(d("1.47"), result.workHours());
        assertNull(result.status());
        assertNull(result.remainingAfterBillsAndPurchase());
    }

    @Test
    void remainingBalanceIncludesBillsAndPurchaseAndClassifiesThresholds() {
        var safe = calculator.calculate(new ReceiptRequest("Book", d("10"), d("20"), d("100"), d("40"), null, null));
        var tight = calculator.calculate(new ReceiptRequest("Book", d("10"), d("20"), d("100"), d("41"), null, null));
        var zero = calculator.calculate(new ReceiptRequest("Book", d("10"), d("20"), d("100"), d("90"), null, null));
        var overdrawn = calculator.calculate(new ReceiptRequest("Book", d("10.01"), d("20"), d("100"), d("90"), null, null));
        assertEquals("SAFE", safe.status());
        assertEquals(d("50.00"), safe.remainingAfterBillsAndPurchase());
        assertEquals("TIGHT", tight.status());
        assertEquals("TIGHT", zero.status());
        assertEquals("OVERDRAWN", overdrawn.status());
    }

    @Test
    void savingsDelayRoundsUpAndZeroWeeklySavingsDoesNotInventAResult() {
        var result = calculator.calculate(new ReceiptRequest("Shoes", d("31"), null, null, null, d("500"), d("15")));
        assertEquals(d("3"), result.weeksDelayed());
        var noSavings = calculator.calculate(new ReceiptRequest("Shoes", d("31"), null, null, null, d("500"), d("0")));
        assertNull(noSavings.weeksDelayed());
        var free = calculator.calculate(new ReceiptRequest("Free", d("0"), null, null, null, d("500"), d("0")));
        assertEquals(d("0"), free.weeksDelayed());
    }

    @Test
    void rejectsZeroPayAndNegativeAmounts() {
        assertThrows(IllegalArgumentException.class, () -> calculator.calculate(new ReceiptRequest("Book", d("1"), d("0"), null, null, null, null)));
        assertThrows(IllegalArgumentException.class, () -> calculator.calculate(new ReceiptRequest("Book", d("-1"), null, null, null, null, null)));
        assertThrows(IllegalArgumentException.class, () -> calculator.calculate(new ReceiptRequest("Book", d("1"), null, d("10"), d("-1"), null, null)));
    }

    @Test
    void requiresItemAndPriceAndLimitsItemLength() {
        assertThrows(IllegalArgumentException.class, () -> calculator.calculate(new ReceiptRequest(" ", d("1"), null, null, null, null, null)));
        assertThrows(IllegalArgumentException.class, () -> calculator.calculate(new ReceiptRequest("x".repeat(81), d("1"), null, null, null, null, null)));
        assertThrows(IllegalArgumentException.class, () -> calculator.calculate(new ReceiptRequest("Book", null, null, null, null, null, null)));
    }
}
