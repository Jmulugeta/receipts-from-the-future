package com.receiptsfromthefuture;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.*;

class ReceiptCalculatorTest {
    private final ReceiptCalculator calculator = new ReceiptCalculator();
    private static BigDecimal d(String value) { return new BigDecimal(value); }

    @Test
    void defaultsPayAndCalculatesHoursToSixDecimals() {
        var result = calculator.calculate(new ReceiptRequest("Textbook", d("25"), null, null, null, null, null));
        assertEquals(d("17.00"), result.hourlyPay());
        assertEquals(d("1.470588"), result.workHours());
        assertNull(result.status());
        assertNull(result.remainingAfterBillsAndPurchase());
        assertNull(result.remainingIfWalkedAway());
    }

    @Test
    void requestedTwoHundredDollarExampleUsesExactBackendHoursAndZeroBalanceIsTight() {
        var noDetails = calculator.calculate(new ReceiptRequest("Textbook", d("200"), null, null, null, null, null));
        var result = calculator.calculate(new ReceiptRequest("Textbook", d("200"), d("17"), d("500"), d("300"), null, null));
        var overdrawn = calculator.calculate(new ReceiptRequest("Textbook", d("200"), d("17"), d("500"), d("400"), null, null));
        assertEquals(d("17.00"), noDetails.hourlyPay());
        assertEquals(d("11.764706"), noDetails.workHours());
        assertNull(noDetails.remainingAfterBillsAndPurchase());
        assertNull(noDetails.weeksDelayed());
        assertEquals(d("11.764706"), result.workHours());
        assertEquals(d("0.00"), result.remainingAfterBillsAndPurchase());
        assertEquals(d("200.00"), result.remainingIfWalkedAway());
        assertEquals("TIGHT", result.status());
        assertEquals(d("-100.00"), overdrawn.remainingAfterBillsAndPurchase());
        assertEquals(d("100.00"), overdrawn.remainingIfWalkedAway());
        assertEquals("OVERDRAWN", overdrawn.status());
    }

    @Test
    void optionalResultsStayMissingUntilBothRelatedInputsArePresent() {
        var missingBills = calculator.calculate(new ReceiptRequest("Textbook", d("200"), null, d("500"), null, null, null));
        var missingWeeklySavings = calculator.calculate(new ReceiptRequest("Textbook", d("200"), null, null, null, d("1000"), null));
        var missingGoal = calculator.calculate(new ReceiptRequest("Textbook", d("200"), null, null, null, null, d("25")));
        assertNull(missingBills.remainingAfterBillsAndPurchase());
        assertNull(missingBills.remainingIfWalkedAway());
        assertNull(missingBills.status());
        assertNull(missingWeeklySavings.weeksDelayed());
        assertNull(missingGoal.weeksDelayed());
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
        var requestedExample = calculator.calculate(new ReceiptRequest("Textbook", d("200"), null, null, null, d("1000"), d("25")));
        assertEquals(d("8"), requestedExample.weeksDelayed());
        var noSavings = calculator.calculate(new ReceiptRequest("Shoes", d("31"), null, null, null, d("500"), d("0")));
        assertNull(noSavings.weeksDelayed());
    }

    @Test
    void rejectsZeroPayAndNegativeAmounts() {
        assertThrows(IllegalArgumentException.class, () -> calculator.calculate(new ReceiptRequest("Book", d("1"), d("0"), null, null, null, null)));
        assertThrows(IllegalArgumentException.class, () -> calculator.calculate(new ReceiptRequest("Book", d("0"), null, null, null, null, null)));
        assertThrows(IllegalArgumentException.class, () -> calculator.calculate(new ReceiptRequest("Book", d("-1"), null, null, null, null, null)));
        assertThrows(IllegalArgumentException.class, () -> calculator.calculate(new ReceiptRequest("Book", d("1"), d("-1"), null, null, null, null)));
        assertThrows(IllegalArgumentException.class, () -> calculator.calculate(new ReceiptRequest("Book", d("1"), null, d("-1"), null, null, null)));
        assertThrows(IllegalArgumentException.class, () -> calculator.calculate(new ReceiptRequest("Book", d("1"), null, d("10"), d("-1"), null, null)));
        assertThrows(IllegalArgumentException.class, () -> calculator.calculate(new ReceiptRequest("Book", d("1"), null, null, null, d("-1"), null)));
        assertThrows(IllegalArgumentException.class, () -> calculator.calculate(new ReceiptRequest("Book", d("1"), null, null, null, null, d("-1"))));
    }

    @Test
    void requiresItemAndPriceAndLimitsItemLength() {
        assertThrows(IllegalArgumentException.class, () -> calculator.calculate(new ReceiptRequest(" ", d("1"), null, null, null, null, null)));
        assertThrows(IllegalArgumentException.class, () -> calculator.calculate(new ReceiptRequest("x".repeat(81), d("1"), null, null, null, null, null)));
        assertThrows(IllegalArgumentException.class, () -> calculator.calculate(new ReceiptRequest("Book", null, null, null, null, null, null)));
    }
}
