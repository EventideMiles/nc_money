<?php

namespace OCA\Money\tests\Unit;

use InvalidArgumentException;

use OCA\Money\Utils\MoneyString;

use PHPUnit\Framework\TestCase;

class MoneyStringTest extends TestCase {

  public function testNormalizeRecoversFourDecimalValueStrings() {
    $this->assertSame('0.1000', MoneyString::normalize(0.10, 4));
    $this->assertSame('2.6750', MoneyString::normalize(2.675, 4));
    $this->assertSame('-1234.5600', MoneyString::normalize(-1234.56, 4));
    $this->assertSame('3.3333', MoneyString::normalize(3.33333333, 4));
  }

  public function testNormalizeUsesSixDecimalScaleForConvertRate() {
    $this->assertSame('1.200000', MoneyString::normalize(1.2, 6));
    $this->assertSame('1.000000', MoneyString::normalize(1.0, 6));
  }

  public function testNormalizeEmitsPositiveZero() {
    $this->assertSame('0.0000', MoneyString::normalize(-0.0, 4));
    $this->assertSame('0.0000', MoneyString::normalize(-0.00001, 4));
  }

  public function testNormalizeRejectsNonFiniteValues() {
    foreach ([NAN, INF, -INF] as $value) {
      try {
        MoneyString::normalize($value, 4);
        $this->fail('Expected InvalidArgumentException for ' . $value);
      } catch (InvalidArgumentException $e) {
        $this->assertNotSame('', $e->getMessage());
      }
    }
  }

  public function testNormalizeRejectsValuesOutsideColumnRange() {
    foreach ([1e15, -1e15] as $value) {
      try {
        MoneyString::normalize($value, 4);
        $this->fail('Expected InvalidArgumentException for ' . $value);
      } catch (InvalidArgumentException $e) {
        $this->assertNotSame('', $e->getMessage());
      }
    }

    foreach ([1e13, -1e13] as $value) {
      try {
        MoneyString::normalize($value, 6);
        $this->fail('Expected InvalidArgumentException for ' . $value);
      } catch (InvalidArgumentException $e) {
        $this->assertNotSame('', $e->getMessage());
      }
    }
  }

  public function testFormat2dpRoundsHalfAwayFromZero() {
    $this->assertSame('0.10', MoneyString::format2dp('0.1000'));
    $this->assertSame('1.01', MoneyString::format2dp('1.0050'));
    $this->assertSame('-1.01', MoneyString::format2dp('-1.0050'));
    $this->assertSame('2.68', MoneyString::format2dp('2.6750'));
    $this->assertSame('3.33', MoneyString::format2dp('3.3333'));
    $this->assertSame('-1234.56', MoneyString::format2dp('-1234.5600'));
  }

  public function testFormat2dpCarriesAndSuppressesNegativeZero() {
    $this->assertSame('10.00', MoneyString::format2dp('9.9950'));
    $this->assertSame('0.00', MoneyString::format2dp('-0.0049'));
    $this->assertSame('-0.01', MoneyString::format2dp('-0.0050'));
    $this->assertSame('12.00', MoneyString::format2dp('12'));
    $this->assertSame('0.00', MoneyString::format2dp('-0.0000'));
  }

  public function testFormat2dpRejectsNonDecimalStrings() {
    $this->expectException(InvalidArgumentException::class);
    MoneyString::format2dp('12e3');
  }

}
