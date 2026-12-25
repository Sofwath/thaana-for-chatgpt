"""Require a complete, passing run of the browser suite in Actions."""
import sys
import unittest

from test_extension import ExtensionIntegration


def main():
    suite = unittest.defaultTestLoader.loadTestsFromTestCase(ExtensionIntegration)
    expected = suite.countTestCases()
    if expected < 107:
        sys.exit(f"Expected at least 107 browser cases, discovered {expected}")
    result = unittest.TextTestRunner(verbosity=2).run(suite)
    if (not result.wasSuccessful() or result.testsRun != expected
            or result.skipped or result.expectedFailures):
        sys.exit("Browser suite failed or did not pass every case")
    print(f"All {expected} browser tests passed")


if __name__ == "__main__":
    main()
